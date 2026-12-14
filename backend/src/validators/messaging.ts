import { z } from "zod"
import { id, optionalText } from "./common.js"

const body = z.string({ error: "Message is required" }).trim().min(1, "Message is required").max(2000, "Message is too long (2000 characters max)")

// Parents and teachers only send `message`; a school admin also picks recipients.
export const sendMessageSchema = z.object({
  message:   body,
  regarding: optionalText(200),
  toRole:    z.enum(["PARENT", "TEACHER"], "toRole must be PARENT or TEACHER").optional(),
  toIds:     z.array(id("recipient id")).max(500).optional(),
})

export const replySchema = z.object({
  message:   body,
  regarding: optionalText(200),
})

export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role:    z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      }),
      { error: "messages array required" },
    )
    .min(1, "messages array required")
    .max(40, "Conversation too long, please start a new chat"),
})

export type SendMessageInput = z.infer<typeof sendMessageSchema>
export type ReplyInput       = z.infer<typeof replySchema>
export type ChatInput        = z.infer<typeof chatSchema>
