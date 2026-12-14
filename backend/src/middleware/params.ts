import type { NextFunction, Request, Response } from "express"
import { notFound } from "../lib/http-error.js"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// router.param("id", uuidParam): an id that isn't a UUID can't exist, so answer
// 404 instead of letting PostgreSQL reject the query.
export function uuidParam(_req: Request, _res: Response, next: NextFunction, value: string) {
  if (!UUID.test(value)) throw notFound()
  next()
}
