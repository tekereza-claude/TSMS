import { generatePassword } from "../lib/codes.js"
import { env } from "../lib/env.js"
import { badRequest, conflict, notFound } from "../lib/http-error.js"
import { approvedEmail, credentialsEmail, rejectedEmail, sendMailSafely } from "../lib/mailer.js"
import { hashPassword } from "../lib/password.js"
import { prisma } from "../lib/prisma.js"
import { ownSchoolId, requireSchoolId } from "../lib/scope.js"
import type { AccessTokenPayload } from "../lib/tokens.js"
import type { UpdateSchoolInput } from "../validators/school.js"

const loginUrl = () => `${env.APP_URL}/auth/signin`

// ─── Public ──────────────────────────────────────────────────────────────────

// Approved schools' id + name, for the parent sign-up school picker.
export function listPublicSchools() {
  return prisma.school.findMany({
    where:   { status: "APPROVED" },
    select:  { id: true, name: true },
    orderBy: { name: "asc" },
  })
}

// A school's students not yet claimed by a pending/approved parent, for the
// parent sign-up "select your children" step. Only names and class are shown.
export async function listUnclaimedStudents(schoolId: string) {
  const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { status: true } })
  if (!school || school.status !== "APPROVED") throw notFound("School not found")

  return prisma.student.findMany({
    where:   { schoolId, parents: { none: { status: { in: ["PENDING", "APPROVED"] } } } },
    select:  { id: true, firstName: true, lastName: true, class: { select: { id: true, name: true, grade: true } } },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  })
}

// ─── Super admin / school admin ──────────────────────────────────────────────

export async function listSchools(user: AccessTokenPayload) {
  if (user.role === "SCHOOL_ADMIN") {
    const school = await prisma.school.findUnique({
      where:   { id: requireSchoolId(user) },
      include: { subscription: true },
    })
    if (!school) throw notFound("School not found")
    return school
  }
  return prisma.school.findMany({ include: { subscription: true }, orderBy: { createdAt: "desc" } })
}

export async function createSchool(input: { name: string; email: string; address?: string; phone?: string }) {
  const existing = await prisma.school.findUnique({ where: { email: input.email }, select: { id: true } })
  if (existing) throw badRequest("A school with this email already exists")
  return prisma.school.create({ data: input })
}

export async function getSchool(user: AccessTokenPayload, id: string) {
  // A school admin may only read their own school.
  if (user.role === "SCHOOL_ADMIN" && user.schoolId !== id) throw notFound("School not found")
  const school = await prisma.school.findUnique({ where: { id }, include: { subscription: true } })
  if (!school) throw notFound("School not found")
  return school
}

// Updates a school. Approving a school sends its admin an email: a school
// that applied itself already has an admin who chose a password; a school
// added by a super admin gets an admin account with a generated password.
export async function updateSchool(id: string, input: UpdateSchoolInput) {
  const before = await prisma.school.findUnique({
    where:  { id },
    select: { status: true, admin: { select: { user: { select: { email: true } } } } },
  })
  if (!before) throw notFound("School not found")

  if (input.email) {
    const taken = await prisma.school.findFirst({ where: { email: input.email, id: { not: id } }, select: { id: true } })
    if (taken) throw badRequest("A school with this email already exists")
  }

  const justApproved = input.status === "APPROVED" && before.status !== "APPROVED"
  const justRejected = input.status === "REJECTED" && before.status !== "REJECTED"

  let newAdmin: { name: string; email: string; password: string } | null = null

  const school = await prisma.$transaction(async (tx) => {
    const updated = await tx.school.update({ where: { id }, data: input })

    if (justApproved && !before.admin) {
      const adminEmail = updated.email
      const existingUser = await tx.user.findUnique({ where: { email: adminEmail }, select: { id: true } })
      if (existingUser) {
        throw conflict(
          `Cannot create an admin account: ${adminEmail} is already used by another account. Change the school's email first.`,
        )
      }
      const plain = generatePassword()
      const user = await tx.user.create({
        data: {
          name:     `${updated.name} Admin`,
          email:    adminEmail,
          password: await hashPassword(plain),
          role:     "SCHOOL_ADMIN",
        },
      })
      await tx.schoolAdmin.create({ data: { userId: user.id, schoolId: id } })
      newAdmin = { name: user.name, email: adminEmail, password: plain }
    }
    return updated
  })

  // Emails go out only after the change is saved.
  if (justApproved) {
    const created = newAdmin as { name: string; email: string; password: string } | null
    if (created) {
      await sendMailSafely(
        created.email,
        `Your TSMS School Admin Account — ${school.name}`,
        credentialsEmail({ schoolName: school.name, adminName: created.name, email: created.email, password: created.password, loginUrl: loginUrl() }),
      )
    } else if (before.admin) {
      await sendMailSafely(
        before.admin.user.email,
        `${school.name} has been approved on TSMS`,
        approvedEmail({
          title:    `Your application for ${school.name} has been approved. You can now sign in with the email and password you chose.`,
          loginUrl: loginUrl(),
        }),
      )
    }
  }
  if (justRejected) {
    await sendMailSafely(
      school.email,
      `Your TSMS application for ${school.name} was not approved`,
      rejectedEmail({
        title: `Your application to register ${school.name} on TSMS was not approved. Please contact the platform administrator for more information.`,
      }),
    )
  }

  return school
}

// Deletes a school with all its classes, students, marks, fees and messages,
// and the login accounts that only existed for it: its admin, its teachers,
// and parents whose children were all at this school.
export async function deleteSchool(id: string) {
  const school = await prisma.school.findUnique({
    where:  { id },
    select: {
      admin:    { select: { userId: true } },
      teachers: { select: { userId: true } },
      students: { select: { parents: { select: { userId: true, children: { select: { schoolId: true } } } } } },
    },
  })
  if (!school) throw notFound("School not found")

  const parentUserIds = school.students
    .flatMap((s) => s.parents)
    .filter((p) => p.children.every((c) => c.schoolId === id))
    .map((p) => p.userId)

  const userIds = [
    ...(school.admin ? [school.admin.userId] : []),
    ...school.teachers.map((t) => t.userId),
    ...parentUserIds,
  ]

  await prisma.$transaction([
    prisma.school.delete({ where: { id } }),
    prisma.user.deleteMany({ where: { id: { in: [...new Set(userIds)] } } }),
  ])
}

// ─── Own school (admin, teacher, parent) ─────────────────────────────────────

export async function getOwnSchool(user: AccessTokenPayload) {
  const schoolId = await ownSchoolId(user)
  if (!schoolId) throw badRequest("No school could be determined for your account")
  const school = await prisma.school.findUnique({
    where:  { id: schoolId },
    select: { id: true, name: true, currentTerm: true },
  })
  if (!school) throw notFound("School not found")
  return school
}

export function setCurrentTerm(user: AccessTokenPayload, currentTerm: string) {
  return prisma.school.update({
    where:  { id: requireSchoolId(user) },
    data:   { currentTerm },
    select: { id: true, name: true, currentTerm: true },
  })
}
