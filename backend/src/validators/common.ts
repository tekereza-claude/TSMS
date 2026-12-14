import { z } from "zod"

export const email = (label = "Email") =>
  z.string({ error: `${label} is required` }).trim().toLowerCase().pipe(z.email(`${label} is not valid`))

export const requiredText = (label: string, max = 200) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`)

// "" and missing both mean "not provided".
export const optionalText = (max = 500) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : undefined))

// "" or null means "clear it"; missing means "leave unchanged".
export const clearableText = (max = 500) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === undefined ? undefined : v || null))

export const id = (label = "id") => z.uuid(`${label} is not valid`)

// Optional id: "" or null clears the link, missing leaves it unchanged.
export const clearableId = (label = "id") =>
  z.union([z.uuid(`${label} is not valid`), z.literal(""), z.null()]).optional()
    .transform((v) => (v === undefined ? undefined : v || null))

export const password = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(200, "Password is too long")

// Base64 data URL for profile pictures, up to ~3 MB of image data.
export const picture = z.string().max(4_000_000, "Picture is too large")
