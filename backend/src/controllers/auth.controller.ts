import type { Request, Response } from "express"
import * as auth from "../services/auth.service.js"

export async function login(req: Request, res: Response) {
  res.json(await auth.login(req.body))
}

export async function loginWithGoogle(req: Request, res: Response) {
  res.json(await auth.loginWithGoogle(req.body.credential))
}

export async function refresh(req: Request, res: Response) {
  res.json(await auth.refresh(req.body.refreshToken))
}

export async function logout(req: Request, res: Response) {
  await auth.logout(req.body.refreshToken)
  res.status(204).end()
}

export async function applySchool(req: Request, res: Response) {
  res.status(201).json(await auth.applySchool(req.body))
}

export async function applyParent(req: Request, res: Response) {
  res.status(201).json(await auth.applyParent(req.body))
}

export async function forgotPassword(req: Request, res: Response) {
  res.json(await auth.forgotPassword(req.body.email))
}

export async function resetPassword(req: Request, res: Response) {
  res.json(await auth.resetPassword(req.body))
}
