import "dotenv/config"
import { z } from "zod"

// All configuration comes from environment variables, checked once at startup
// so a missing secret fails fast instead of at the first request.
const schema = z.object({
  NODE_ENV:   z.enum(["development", "test", "production"]).default("development"),
  PORT:       z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Comma-separated list of origins allowed to call the API from a browser,
  // e.g. "http://localhost:3001,https://tsms.example.com". Use "*" to allow any.
  CORS_ORIGINS: z.string().default("http://localhost:3001"),

  // Public URL of the frontend, used to build links in emails.
  APP_URL: z.string().default("http://localhost:3001"),

  JWT_ACCESS_SECRET:      z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_ACCESS_TTL:         z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  SMTP_HOST:   z.string().optional(),
  SMTP_PORT:   z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z.string().optional().transform((v) => v === "true"),
  SMTP_USER:   z.string().optional(),
  SMTP_PASS:   z.string().optional(),
  SMTP_FROM:   z.string().optional(),

  GEMINI_API_KEY: z.string().optional(),

  // Where messages from the public contact form are emailed. Leave unset to turn
  // the form off (the API then answers 503 and the page offers the email address).
  CONTACT_INBOX: z.string().email().optional(),

  // OAuth client ID from Google Cloud Console (APIs & Services > Credentials).
  // Leave unset to turn "Sign in with Google" off.
  GOOGLE_CLIENT_ID: z.string().optional(),
  // A "-latest" alias keeps working when Google retires a model version.
  GEMINI_MODEL:   z.string().default("gemini-flash-latest"),
})

const parsed = schema.safeParse(process.env)

if (!parsed.success) {
  console.error("Invalid environment configuration:")
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`)
  }
  process.exit(1)
}

export const env = parsed.data
