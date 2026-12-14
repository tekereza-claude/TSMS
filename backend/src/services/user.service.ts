import { badRequest, notFound } from "../lib/http-error.js"
import { hashPassword, verifyPassword } from "../lib/password.js"
import { prisma } from "../lib/prisma.js"
import type { UpdateMeInput } from "../validators/auth.js"
import { revokeAllSessions } from "./auth.service.js"

const publicUser = { id: true, name: true, email: true, role: true, profilePicture: true } as const

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUser })
  if (!user) throw notFound("User not found")
  return user
}

// Lets any signed-in user change their picture, email or password. Changing
// the email or password requires the current password.
export async function updateMe(userId: string, body: UpdateMeInput) {
  const data: { profilePicture?: string | null; email?: string; password?: string } = {}

  if (body.profilePicture !== undefined) data.profilePicture = body.profilePicture || null

  const wantsEmailChange    = !!body.email
  const wantsPasswordChange = !!body.newPassword

  if (wantsEmailChange || wantsPasswordChange) {
    if (!body.currentPassword) throw badRequest("Enter your current password to confirm this change")

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, password: true } })
    if (!user) throw notFound("User not found")

    const valid = await verifyPassword(user.password, body.currentPassword)
    if (!valid) throw badRequest("Current password is incorrect")

    if (wantsEmailChange && body.email !== user.email) {
      const taken = await prisma.user.findFirst({
        where:  { email: body.email, id: { not: userId } },
        select: { id: true },
      })
      if (taken) throw badRequest("That email is already in use")
      data.email = body.email
    }

    if (wantsPasswordChange) {
      if (body.newPassword!.length < 8) throw badRequest("New password must be at least 8 characters")
      data.password = await hashPassword(body.newPassword!)
    }
  }

  const updated = await prisma.user.update({ where: { id: userId }, data, select: publicUser })

  // A new password signs out the user's other devices.
  if (data.password) await revokeAllSessions(userId)

  return updated
}
