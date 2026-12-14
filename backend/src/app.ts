import cors from "cors"
import express from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import { env } from "./lib/env.js"
import { prisma } from "./lib/prisma.js"
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js"
import { apiRouter } from "./routes/index.js"

export function createApp() {
  const app = express()

  // Behind a reverse proxy (Nginx, Render, Railway…) this makes req.ip the real
  // client address, which the rate limiter relies on.
  app.set("trust proxy", 1)

  app.use(helmet())

  // Browsers are limited to CORS_ORIGINS. Mobile apps, Postman and other
  // servers don't send an Origin header and are not affected by CORS.
  const origins = env.CORS_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
  app.use(cors({ origin: origins.includes("*") ? true : origins }))

  // Large enough for base64 profile pictures.
  app.use(express.json({ limit: "5mb" }))

  app.use(
    "/api",
    rateLimit({
      windowMs:        60 * 1000,
      limit:           300,
      standardHeaders: "draft-8",
      legacyHeaders:   false,
      message:         { error: "Too many requests, please slow down" },
    }),
  )

  // Liveness + database check, for uptime monitors and load balancers.
  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      res.json({ status: "ok", database: "ok" })
    } catch {
      res.status(503).json({ status: "error", database: "unreachable" })
    }
  })

  app.use("/api/v1", apiRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
