import type { NextFunction, Request, Response } from "express"
import type { ZodType } from "zod"

// Validates req.body against a zod schema and replaces it with the parsed
// (trimmed, lower-cased, defaulted) value. Failures go to the error handler.
export function validateBody(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.body = schema.parse(req.body ?? {})
    next()
  }
}
