import { Router, type Request, type Response } from "express"
import { rateLimit } from "express-rate-limit"
import { currentUser, param } from "../lib/request.js"
import { authenticate, requireRole } from "../middleware/auth.js"
import { uuidParam } from "../middleware/params.js"
import { validateBody } from "../middleware/validate.js"
import { streamReply } from "../services/chat.service.js"
import * as conversations from "../services/conversation.service.js"
import { chatSchema, replySchema, sendMessageSchema } from "../validators/messaging.js"

// /conversations
export const conversationRouter = Router()
conversationRouter.param("id", uuidParam)
conversationRouter.use(authenticate, requireRole("PARENT", "TEACHER", "SCHOOL_ADMIN"))

conversationRouter.get("/", async (req: Request, res: Response) => {
  res.json(await conversations.listConversations(currentUser(req)))
})

conversationRouter.post("/", validateBody(sendMessageSchema), async (req: Request, res: Response) => {
  res.status(201).json(await conversations.sendMessage(currentUser(req), req.body))
})

conversationRouter.get("/:id/messages", async (req: Request, res: Response) => {
  res.json(await conversations.listMessages(currentUser(req), param(req, "id")))
})

conversationRouter.post("/:id/messages", validateBody(replySchema), async (req: Request, res: Response) => {
  res.status(201).json(await conversations.reply(currentUser(req), param(req, "id"), req.body))
})

conversationRouter.patch("/:id/read", async (req: Request, res: Response) => {
  res.json(await conversations.markThreadRead(currentUser(req), param(req, "id")))
})

// /chat: public AI assistant on the landing page. Each call costs money, so
// it is limited to 15 messages per minute per IP.
export const chatRouter = Router()

const chatLimiter = rateLimit({
  windowMs:        60 * 1000,
  limit:           15,
  standardHeaders: "draft-8",
  legacyHeaders:   false,
  message:         { error: "Too many messages, please wait a moment" },
})

// Streams the answer as Server-Sent Events: `data: {"text": "..."}` chunks,
// then `data: [DONE]`.
chatRouter.post("/", chatLimiter, validateBody(chatSchema), async (req: Request, res: Response) => {
  const stream = streamReply(req.body)

  // Errors before the first chunk (not configured, bad input, Gemini refused)
  // are normal JSON errors from the error handler.
  const first = await stream.next()

  res.writeHead(200, {
    "Content-Type":      "text/event-stream",
    "Cache-Control":     "no-cache",
    "Connection":        "keep-alive",
    "X-Accel-Buffering": "no", // stop Nginx buffering the stream
  })

  let closed = false
  req.on("close", () => { closed = true })

  try {
    if (!first.done) res.write(`data: ${JSON.stringify({ text: first.value })}\n\n`)
    for await (const text of stream) {
      if (closed) break // client went away: stop paying for tokens
      res.write(`data: ${JSON.stringify({ text })}\n\n`)
    }
    if (!closed) res.write("data: [DONE]\n\n")
  } catch (err) {
    console.error("[chat] stream failed:", err)
    if (!closed) res.write(`data: ${JSON.stringify({ error: "The assistant stopped unexpectedly" })}\n\n`)
  } finally {
    res.end()
  }
})
