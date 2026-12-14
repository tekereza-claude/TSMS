import { Router } from "express"
import { rateLimit } from "express-rate-limit"
import * as ctrl from "../controllers/contact.controller.js"
import { validateBody } from "../middleware/validate.js"
import { contactSchema } from "../validators/contact.js"

// Public form, so keep it from being used to flood the inbox: 5 messages an hour per IP.
const contactLimiter = rateLimit({
  windowMs:        60 * 60 * 1000,
  limit:           5,
  standardHeaders: "draft-8",
  legacyHeaders:   false,
  message:         { error: "Too many messages, please try again later" },
})

export const contactRouter = Router()

contactRouter.post("/", contactLimiter, validateBody(contactSchema), ctrl.send)
