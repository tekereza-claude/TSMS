import { prisma } from "./prisma.js"

// In-app notifications. Failures are logged, never thrown: a notification
// must not make the action that triggered it fail.
export async function notifyUsers(userIds: string[], { title, body }: { title: string; body: string }) {
  const unique = [...new Set(userIds)]
  if (unique.length === 0) return
  try {
    await prisma.notification.createMany({ data: unique.map((userId) => ({ userId, title, body })) })
  } catch (err) {
    console.error("[notify] Failed to create notifications:", err)
  }
}

export function notifyUser(userId: string, message: { title: string; body: string }) {
  return notifyUsers([userId], message)
}
