import type { AccessTokenPayload } from "../lib/tokens.js"

declare global {
  namespace Express {
    interface Request {
      // Set by the `authenticate` middleware on protected routes.
      user?: AccessTokenPayload
    }
  }
}

export {}
