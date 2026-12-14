import { z } from "zod"

export const contactSchema = z.object({
  name:    z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(100, "Name is too long"),
  email:   z.string({ error: "Email is required" }).trim().toLowerCase().pipe(z.email("Email is not valid")),
  school:  z.string().trim().max(150, "School name is too long").optional().transform((v) => (v ? v : undefined)),
  role:    z.enum(["SCHOOL_ADMIN", "TEACHER", "PARENT", "OTHER"]).optional(),
  message: z
    .string({ error: "Message is required" })
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(5000, "Message is too long"),
})

export type ContactInput = z.infer<typeof contactSchema>
