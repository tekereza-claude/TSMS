import type { NextFunction, Request, Response } from "express"
import type { UserRole } from "../generated/prisma/client.js"
import { forbidden, unauthorized } from "../lib/http-error.js"
import { verifyAccessToken } from "../lib/tokens.js"

// Requires a valid `Authorization: Bearer <access token>` header and puts the
// token's claims on req.user.
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith("Bearer ")) throw unauthorized("Missing access token")

  try {
    req.user = verifyAccessToken(header.slice("Bearer ".length).trim())
  } catch {
    throw unauthorized("Invalid or expired access token")
  }
  next()
}

// Use after `authenticate`: allows the request only for the listed roles.
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized()
    if (!roles.includes(req.user.role)) throw forbidden()
    next()
  }
}
