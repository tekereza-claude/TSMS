import crypto from "node:crypto"
import jwt, { type SignOptions } from "jsonwebtoken"
import { env } from "./env.js"
import type { UserRole } from "../generated/prisma/client.js"

// ─── Access tokens ───────────────────────────────────────────────────────────
// Short-lived JWTs sent as `Authorization: Bearer <token>`. They carry enough
// to authorise a request without a database lookup.

export interface AccessTokenPayload {
  sub:       string     // user id
  role:      UserRole
  schoolId?: string
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_ACCESS_TTL as SignOptions["expiresIn"],
  })
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] })
  if (typeof decoded === "string" || !decoded.sub || !decoded.role) {
    throw new Error("Malformed access token")
  }
  return { sub: decoded.sub, role: decoded.role as UserRole, schoolId: decoded.schoolId }
}

// ─── Opaque tokens (refresh tokens, password-reset tokens) ───────────────────
// Random strings handed to the client; only their SHA-256 hash is stored, so a
// database leak does not expose usable tokens.

export function randomToken(): string {
  return crypto.randomBytes(32).toString("hex")
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000 // 1 hour
