import { notFound } from "../lib/http-error.js"
import { prisma } from "../lib/prisma.js"

// The newest 200 notifications plus the total unread count.
export async function listNotifications(userId: string) {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.notification.count({ where: { userId, read: false } }),
  ])
  return { notifications, unreadCount }
}

export async function markRead(userId: string, id: string) {
  // Scoped to the owner: someone else's notification id gives 404.
  const { count } = await prisma.notification.updateMany({ where: { id, userId }, data: { read: true } })
  if (count === 0) throw notFound("Notification not found")
  return prisma.notification.findUniqueOrThrow({ where: { id } })
}

export async function markAllRead(userId: string) {
  await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } })
  return { message: "All notifications marked as read" }
}

export function listCareerClusters() {
  return prisma.careerCluster.findMany({ orderBy: [{ order: "asc" }, { title: "asc" }] })
}
