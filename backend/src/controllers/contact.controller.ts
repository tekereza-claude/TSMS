import type { Request, Response } from "express"
import * as contact from "../services/contact.service.js"

export async function send(req: Request, res: Response) {
  await contact.sendContactMessage(req.body)
  res.status(202).json({ ok: true })
}
