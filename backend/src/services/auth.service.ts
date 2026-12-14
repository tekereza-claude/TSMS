import { OAuth2Client } from "google-auth-library"
import { env } from "../lib/env.js"
import { HttpError, badRequest, conflict, forbidden, notFound, unauthorized } from "../lib/http-error.js"
import { passwordResetEmail, sendMail } from "../lib/mailer.js"
import { hashPassword, verifyPassword } from "../lib/password.js"
import { prisma } from "../lib/prisma.js"
import {
  PASSWORD_RESET_TTL_MS,
  hashToken,
  randomToken,
  signAccessToken,
} from "../lib/tokens.js"
import type {
  ApplyParentInput,
  ApplySchoolInput,
  LoginInput,
  ResetPasswordInput,
} from "../validators/auth.js"

const INVALID_CREDENTIALS = "Invalid email or password"
const RESET_LINK_INVALID  = "This reset link is invalid or has expired"

// ─── Sign-in checks ──────────────────────────────────────────────────────────

const userWithRelations = {
  schoolAdmin: { select: { schoolId: true, school: { select: { status: true } } } },
  teacher:     { select: { schoolId: true } },
  parent:      { select: { status: true } },
} as const

function pendingMessage(status: string, subject: "school application" | "parent application") {
  return status === "REJECTED"
    ? `Your ${subject} was rejected. Please contact the school for more information.`
    : `Your ${subject} is still pending approval.`
}

// Decides whether a user may hold a session right now, and which school they
// belong to. Runs at login AND on every refresh, so a school that is suspended
// or a parent who is rejected loses access within one access-token lifetime.
async function resolveSession(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: userWithRelations })
  if (!user) throw unauthorized("Account no longer exists")

  let schoolId: string | undefined

  if (user.role === "SCHOOL_ADMIN") {
    schoolId = user.schoolAdmin?.schoolId
    const status = user.schoolAdmin?.school.status
    if (status && status !== "APPROVED") throw forbidden(pendingMessage(status, "school application"))
  } else if (user.role === "TEACHER") {
    schoolId = user.teacher?.schoolId
  } else if (user.role === "PARENT") {
    const status = user.parent?.status
    if (status && status !== "APPROVED") throw forbidden(pendingMessage(status, "parent application"))
  }

  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role, schoolId },
  }
}

async function issueTokens(user: { id: string; role: Parameters<typeof signAccessToken>[0]["role"]; schoolId?: string }) {
  const accessToken  = signAccessToken({ sub: user.id, role: user.role, schoolId: user.schoolId })
  const refreshToken = randomToken()

  await prisma.refreshToken.create({
    data: {
      userId:    user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  })

  return { accessToken, refreshToken, tokenType: "Bearer", accessTokenExpiresIn: env.JWT_ACCESS_TTL }
}

// ─── Public operations ───────────────────────────────────────────────────────

export async function login({ email, password }: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } })
  if (!user) throw unauthorized(INVALID_CREDENTIALS)

  const valid = await verifyPassword(user.password, password)
  if (!valid) throw unauthorized(INVALID_CREDENTIALS)

  const session = await resolveSession(user.id)
  return { ...(await issueTokens(session.user)), user: session.user }
}

// "Sign in with Google". The browser gets an ID token from Google and sends it
// here; we check its signature, audience and expiry, then sign in the TSMS
// account with the same (Google-verified) email. Accounts are never created
// here: every role needs approval by a school or platform administrator first.
const googleClient = new OAuth2Client()

export async function loginWithGoogle(credential: string) {
  if (!env.GOOGLE_CLIENT_ID) throw new HttpError(503, "Google sign-in is not configured")

  let email: string | undefined
  try {
    const ticket  = await googleClient.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID })
    const payload = ticket.getPayload()
    if (payload?.email_verified) email = payload.email?.toLowerCase()
  } catch {
    throw unauthorized("Google sign-in failed, please try again")
  }
  if (!email) throw unauthorized("Your Google account's email address is not verified")

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (!user) {
    throw unauthorized(
      "There is no TSMS account for this Google email. Use the email your school registered, or apply first.",
    )
  }

  const session = await resolveSession(user.id)
  return { ...(await issueTokens(session.user)), user: session.user }
}

// Exchanges a refresh token for a new access token AND a new refresh token
// (rotation). Re-using an already rotated token is treated as theft: every
// session of that user is revoked.
export async function refresh(refreshToken: string) {
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } })
  if (!stored) throw unauthorized("Invalid refresh token")

  if (stored.revokedAt) {
    await revokeAllSessions(stored.userId)
    throw unauthorized("Refresh token has already been used; please sign in again")
  }
  if (stored.expiresAt.getTime() <= Date.now()) throw unauthorized("Refresh token has expired")

  // Only one of two concurrent refreshes with the same token may win.
  const { count } = await prisma.refreshToken.updateMany({
    where: { id: stored.id, revokedAt: null },
    data:  { revokedAt: new Date() },
  })
  if (count === 0) throw unauthorized("Invalid refresh token")

  const session = await resolveSession(stored.userId)
  return { ...(await issueTokens(session.user)), user: session.user }
}

export async function logout(refreshToken: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data:  { revokedAt: new Date() },
  })
}

export async function revokeAllSessions(userId: string) {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data:  { revokedAt: new Date() },
  })
}

export async function applySchool(input: ApplySchoolInput) {
  const [existingSchool, existingUser] = await Promise.all([
    prisma.school.findUnique({ where: { email: input.schoolEmail }, select: { id: true } }),
    prisma.user.findUnique({ where: { email: input.adminEmail }, select: { id: true } }),
  ])
  if (existingSchool) throw badRequest("A school with this email has already applied")
  if (existingUser) throw badRequest("A user with this email already exists")

  const password = await hashPassword(input.adminPassword)

  await prisma.$transaction(async (tx) => {
    const school = await tx.school.create({
      data: {
        name:    input.schoolName,
        email:   input.schoolEmail,
        address: input.schoolAddress,
        phone:   input.schoolPhone,
        status:  "PENDING",
      },
    })
    const user = await tx.user.create({
      data: { name: input.adminName, email: input.adminEmail, password, role: "SCHOOL_ADMIN" },
    })
    await tx.schoolAdmin.create({ data: { userId: user.id, schoolId: school.id } })
  })

  return {
    message: "Application submitted. You'll be able to sign in once a platform administrator approves your school.",
  }
}

export async function applyParent(input: ApplyParentInput) {
  const school = await prisma.school.findUnique({ where: { id: input.schoolId }, select: { status: true } })
  if (!school || school.status !== "APPROVED") throw notFound("School not found")

  const existingUser = await prisma.user.findUnique({ where: { email: input.parentEmail }, select: { id: true } })
  if (existingUser) throw badRequest("A user with this email already exists")

  const password = await hashPassword(input.parentPassword)

  // Checked inside a serializable transaction: two parents applying for the
  // same child at the same moment cannot both succeed.
  await prisma.$transaction(
    async (tx) => {
      const students = await tx.student.findMany({
        where:  { id: { in: input.studentIds }, schoolId: input.schoolId },
        select: {
          id: true, firstName: true, lastName: true,
          parents: { where: { status: { in: ["PENDING", "APPROVED"] } }, select: { id: true } },
        },
      })
      if (students.length !== input.studentIds.length) {
        throw notFound("One or more selected children could not be found at this school")
      }
      const alreadyLinked = students.filter((s) => s.parents.length > 0)
      if (alreadyLinked.length > 0) {
        throw conflict(
          `Already linked to another parent: ${alreadyLinked.map((s) => `${s.firstName} ${s.lastName}`).join(", ")}`,
        )
      }

      const user = await tx.user.create({
        data: { name: input.parentName, email: input.parentEmail, password, role: "PARENT" },
      })
      await tx.parent.create({
        data: {
          userId:   user.id,
          phone:    input.parentPhone,
          status:   "PENDING",
          children: { connect: students.map((s) => ({ id: s.id })) },
        },
      })
    },
    { isolationLevel: "Serializable" },
  )

  return {
    message: "Application submitted. You'll be able to sign in once the school administrator approves it.",
  }
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } })

  if (user) {
    const token = randomToken()
    await prisma.user.update({
      where: { id: user.id },
      data:  {
        resetPasswordTokenHash: hashToken(token),
        resetPasswordExpires:   new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    })

    const resetUrl = `${env.APP_URL}/auth/reset-password?token=${token}&email=${encodeURIComponent(user.email)}`
    try {
      await sendMail(user.email, "Reset your TSMS password", passwordResetEmail({ name: user.name, resetUrl }))
    } catch (mailErr) {
      console.error("[mailer] Failed to send password reset email:", mailErr)
    }
  }

  // Same answer either way, so the endpoint can't be used to discover accounts.
  return { message: "If an account exists for that email, a password reset link has been sent." }
}

export async function resetPassword({ email, token, password }: ResetPasswordInput) {
  const user = await prisma.user.findUnique({
    where:  { email },
    select: { id: true, resetPasswordTokenHash: true, resetPasswordExpires: true },
  })

  const valid =
    !!user &&
    user.resetPasswordTokenHash === hashToken(token) &&
    !!user.resetPasswordExpires &&
    user.resetPasswordExpires.getTime() > Date.now()

  if (!valid) throw badRequest(RESET_LINK_INVALID)

  await prisma.user.update({
    where: { id: user.id },
    data:  {
      password:               await hashPassword(password),
      resetPasswordTokenHash: null,
      resetPasswordExpires:   null,
    },
  })
  // Sign out every device that was using the old password.
  await revokeAllSessions(user.id)

  return { message: "Your password has been reset. You can now sign in." }
}
