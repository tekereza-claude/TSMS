import type { NextFunction, Request, Response } from "express"
import { ZodError } from "zod"
import { Prisma } from "../generated/prisma/client.js"
import { HttpError } from "../lib/http-error.js"

// Every error ends up here and is returned as `{ error: string, details? }`.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.details ? { details: err.details } : {}) })
    return
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    res.status(400).json({ error: details[0]?.message ?? "Invalid request", details })
    return
  }

  // Malformed JSON body (thrown by express.json()).
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: "Request body is not valid JSON" })
    return
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ error: "A record with these details already exists" })
      return
    }
    if (err.code === "P2034") {
      // Serialization conflict between two transactions touching the same rows.
      res.status(409).json({ error: "Someone else changed this at the same time, please try again" })
      return
    }
    if (err.code === "P2003") {
      // Foreign-key violation, e.g. deleting a subject that still has marks.
      res.status(409).json({ error: "This record is still in use by other records and cannot be changed or deleted" })
      return
    }
    if (err.code === "P2025") {
      res.status(404).json({ error: "Not found" })
      return
    }
  }

  console.error("[error]", err)
  res.status(500).json({ error: "Internal server error" })
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "Route not found" })
}
