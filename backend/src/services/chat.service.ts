import { GoogleGenAI } from "@google/genai"
import { env } from "../lib/env.js"
import { HttpError } from "../lib/http-error.js"
import type { ChatInput } from "../validators/messaging.js"

const SYSTEM_PROMPT = `You are TSMS Assistant, a helpful AI for the Teleparenting School Management System (TSMS).

TSMS is a multi-tenant SaaS platform that connects schools, teachers, and parents.

You help:
- Prospective schools understand how to onboard and what the platform offers
- Parents understand how to track their child's academic progress
- Teachers understand how to manage classes and upload marks via Excel
- Anyone with general questions about the platform

Key features you can explain:
- School registration and approval workflow managed by a Super Admin
- Role-based portals: Super Admin, School Admin, Teacher, Parent
- Mark/grade management via Excel (CSV) upload with full validation
- Real-time academic progress tracking and report cards for parents
- Career insights based on student subject performance
- Subscription plans: Free and Paid

Keep responses concise, friendly, and helpful. If asked about something outside TSMS, politely redirect to platform-related topics. Do not make up specific pricing or features not mentioned above.`

const ai = env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }) : null

// Streams the assistant's answer to the last user message, chunk by chunk.
export async function* streamReply({ messages }: ChatInput): AsyncGenerator<string> {
  if (!ai) throw new HttpError(503, "The assistant is not configured")

  const last = messages[messages.length - 1]
  if (last.role !== "user") throw new HttpError(400, "The last message must be from the user")

  // Gemini history uses user/model roles and must start with a user turn, so
  // a greeting shown by the widget before the first question is dropped.
  const earlier = messages.slice(0, -1)
  const firstUser = earlier.findIndex((m) => m.role === "user")
  const history = (firstUser < 0 ? [] : earlier.slice(firstUser)).map((m) => ({
    role:  m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }))

  const chat = ai.chats.create({
    model:   env.GEMINI_MODEL,
    history,
    config:  { systemInstruction: SYSTEM_PROMPT },
  })

  const stream = await chat.sendMessageStream({ message: last.content })
  for await (const chunk of stream) {
    if (chunk.text) yield chunk.text
  }
}
