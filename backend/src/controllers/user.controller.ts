import type { Request, Response } from "express"
import * as users from "../services/user.service.js"

export async function getMe(req: Request, res: Response) {
  res.json(await users.getMe(req.user!.sub))
}

export async function updateMe(req: Request, res: Response) {
  res.json(await users.updateMe(req.user!.sub, req.body))
}
