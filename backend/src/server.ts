import { createApp } from "./app.js"
import { env } from "./lib/env.js"
import { prisma } from "./lib/prisma.js"

const app = createApp()

const server = app.listen(env.PORT, () => {
  console.info(`TSMS API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`)
})

// Keep idle connections open longer than a load balancer/reverse proxy does
// (typically 60s). With Node's default of 5s, the server can close a
// connection the proxy is about to reuse, and clients see random resets.
server.keepAliveTimeout = 65_000
server.headersTimeout   = 66_000

// Finish in-flight requests and close the database pool on shutdown
// (Docker sends SIGTERM on `docker stop`).
async function shutdown(signal: string) {
  console.info(`${signal} received, shutting down…`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on("SIGTERM", () => void shutdown("SIGTERM"))
process.on("SIGINT",  () => void shutdown("SIGINT"))
