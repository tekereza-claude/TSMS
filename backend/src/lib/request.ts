import type { Request } from "express"
import type { ZodType, z } from "zod"
import { unauthorized } from "./http-error.js"
import type { AccessTokenPayload } from "./tokens.js"

// The signed-in user on a route behind `authenticate`.
export function currentUser(req: Request): AccessTokenPayload {
  if (!req.user) throw unauthorized()
  return req.user
}

// Validates the query string (Express 5's req.query is read-only, so the
// parsed value is returned instead of replacing it).
export function parseQuery<S extends ZodType>(schema: S, req: Request): z.infer<S> {
  return schema.parse(req.query)
}

// Route parameter as a string (Express types allow string | string[]).
export function param(req: Request, name: string): string {
  return String(req.params[name])
}
