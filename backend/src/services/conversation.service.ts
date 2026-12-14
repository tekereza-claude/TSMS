// Messaging between a school admin and the parents and teachers of their
// school. Each parent or teacher has exactly one thread with their school admin.

import type { ConversationRole, UserRole } from "../generated/prisma/client.js"
import { badRequest, notFound } from "../lib/http-error.js"
import { notifyUser } from "../lib/notify.js"
import { prisma } from "../lib/prisma.js"
import { ownSchoolId, requireSchoolId } from "../lib/scope.js"
import type { AccessTokenPayload } from "../lib/tokens.js"
import type { ReplyInput, SendMessageInput } from "../validators/messaging.js"

const withUserSelect = { select: { id: true, name: true, email: true } } as const

// Tells the other side of the thread that a message arrived.
async function notifyOtherSide(schoolId: string, withUserId: string, senderRole: UserRole, body: string) {
  if (senderRole === "SCHOOL_ADMIN") {
    await notifyUser(withUserId, { title: "New message from your school", body })
    return
  }
  const admin = await prisma.schoolAdmin.findUnique({ where: { schoolId }, select: { userId: true } })
  if (admin) {
    await notifyUser(admin.userId, {
      title: `New message from ${senderRole === "TEACHER" ? "a teacher" : "a parent"}`,
      body,
    })
  }
}

// Appends a message to the (school, role, user) thread, creating the thread if needed.
async function postToThread(p: {
  schoolId:     string
  withRole:     ConversationRole
  withUserId:   string
  senderRole:   UserRole
  senderUserId: string
  message:      string
  regarding?:   string
}) {
  const now = new Date()
  const summary = { lastMessageAt: now, lastMessagePreview: p.message, lastMessageSenderRole: p.senderRole }

  const { conversation, message } = await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.upsert({
      where:  { schoolId_withRole_withUserId: { schoolId: p.schoolId, withRole: p.withRole, withUserId: p.withUserId } },
      create: { schoolId: p.schoolId, withRole: p.withRole, withUserId: p.withUserId, ...summary },
      update: summary,
    })
    const message = await tx.message.create({
      data: {
        conversationId: conversation.id,
        senderRole:     p.senderRole,
        senderUserId:   p.senderUserId,
        body:           p.message,
        regarding:      p.regarding,
        createdAt:      now,
      },
    })
    return { conversation, message }
  })

  await notifyOtherSide(p.schoolId, p.withUserId, p.senderRole, p.message)
  return { conversation, message }
}

// SCHOOL_ADMIN: summaries of all threads in their school.
// PARENT / TEACHER: their one thread with its messages, or null if none yet.
export async function listConversations(user: AccessTokenPayload) {
  if (user.role === "SCHOOL_ADMIN") {
    return prisma.conversation.findMany({
      where:   { schoolId: requireSchoolId(user) },
      include: { withUser: withUserSelect },
      orderBy: { lastMessageAt: "desc" },
    })
  }

  const schoolId = await ownSchoolId(user)
  if (!schoolId) return null

  return prisma.conversation.findUnique({
    where:   { schoolId_withRole_withUserId: { schoolId, withRole: user.role as ConversationRole, withUserId: user.sub } },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  })
}

// PARENT / TEACHER: message their school admin.
// SCHOOL_ADMIN: send the same message to several parents or teachers (by
// Parent / Teacher id), each into their own private thread.
export async function sendMessage(user: AccessTokenPayload, input: SendMessageInput) {
  if (user.role !== "SCHOOL_ADMIN") {
    const schoolId = await ownSchoolId(user)
    if (!schoolId) throw badRequest("No school could be determined for your account")
    const role = user.role as ConversationRole
    return postToThread({
      schoolId, withRole: role, withUserId: user.sub, senderRole: role, senderUserId: user.sub,
      message: input.message, regarding: input.regarding,
    })
  }

  const schoolId = requireSchoolId(user)
  if (!input.toRole) throw badRequest("toRole must be PARENT or TEACHER")
  const toIds = [...new Set(input.toIds ?? [])]
  if (toIds.length === 0) throw badRequest("At least one recipient is required")

  // Only recipients in this school; anything else is reported as failed.
  const recipients =
    input.toRole === "TEACHER"
      ? await prisma.teacher.findMany({ where: { id: { in: toIds }, schoolId }, select: { id: true, userId: true } })
      : await prisma.parent.findMany({ where: { id: { in: toIds }, children: { some: { schoolId } } }, select: { id: true, userId: true } })
  const byId = new Map(recipients.map((r) => [r.id, r.userId]))

  const conversations = []
  const failed: { toId: string; error: string }[] = []
  for (const toId of toIds) {
    const withUserId = byId.get(toId)
    if (!withUserId) {
      failed.push({ toId, error: input.toRole === "TEACHER" ? "Teacher not found" : "Parent not found" })
      continue
    }
    const { conversation } = await postToThread({
      schoolId, withRole: input.toRole, withUserId, senderRole: "SCHOOL_ADMIN", senderUserId: user.sub,
      message: input.message, regarding: input.regarding,
    })
    conversations.push(conversation)
  }

  return { sentCount: conversations.length, conversations, failed }
}

// A thread the caller takes part in: the admin of its school, or its parent/teacher.
async function findThread(user: AccessTokenPayload, id: string) {
  const conversation = await prisma.conversation.findFirst({
    where: user.role === "SCHOOL_ADMIN" ? { id, schoolId: requireSchoolId(user) } : { id, withUserId: user.sub },
  })
  if (!conversation) throw notFound("Conversation not found")
  return conversation
}

export async function listMessages(user: AccessTokenPayload, id: string) {
  await findThread(user, id)
  return prisma.message.findMany({ where: { conversationId: id }, orderBy: { createdAt: "asc" } })
}

export async function reply(user: AccessTokenPayload, id: string, input: ReplyInput) {
  const thread = await findThread(user, id)
  const senderRole: UserRole = user.role === "SCHOOL_ADMIN" ? "SCHOOL_ADMIN" : thread.withRole
  const { message } = await postToThread({
    schoolId: thread.schoolId, withRole: thread.withRole, withUserId: thread.withUserId,
    senderRole, senderUserId: user.sub, message: input.message, regarding: input.regarding,
  })
  return message
}

export async function markThreadRead(user: AccessTokenPayload, id: string) {
  await findThread(user, id)
  await prisma.conversation.update({
    where: { id },
    data:  user.role === "SCHOOL_ADMIN" ? { adminLastReadAt: new Date() } : { otherLastReadAt: new Date() },
  })
  return { success: true }
}
