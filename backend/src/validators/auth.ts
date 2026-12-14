import { z } from "zod"

const email = (label = "Email") =>
  z.string({ error: `${label} is required` }).trim().toLowerCase().pipe(z.email(`${label} is not valid`))

const newPassword = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(200, "Password is too long")

const requiredText = (label: string) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`)

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))

export const loginSchema = z.object({
  email:    email(),
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
})

export const googleLoginSchema = z.object({
  credential: requiredText("credential"),
})

export const refreshSchema = z.object({
  refreshToken: requiredText("refreshToken"),
})

export const applySchoolSchema = z.object({
  schoolName:    requiredText("School name"),
  schoolEmail:   email("School email"),
  schoolAddress: optionalText,
  schoolPhone:   optionalText,
  adminName:     requiredText("Your name"),
  adminEmail:    email("Your email"),
  adminPassword: newPassword,
})

export const applyParentSchema = z.object({
  schoolId:       z.uuid("Please select your child's school"),
  parentName:     requiredText("Your name"),
  parentEmail:    email("Your email"),
  parentPassword: newPassword,
  parentPhone:    requiredText("Phone"),
  studentIds:     z
    .array(z.uuid("Invalid child id"), { error: "Please select at least one child" })
    .min(1, "Please select at least one child")
    .transform((ids) => [...new Set(ids)]),
})

export const forgotPasswordSchema = z.object({
  email: email(),
})

export const resetPasswordSchema = z.object({
  email:    email(),
  token:    requiredText("Token"),
  password: newPassword,
})

export const updateMeSchema = z.object({
  // Send null or "" to remove the picture.
  profilePicture:  z.string().max(4_000_000, "Picture is too large").nullable().optional(),
  email:           z.string().trim().toLowerCase().pipe(z.email("Email is not valid")).optional().or(z.literal("")),
  currentPassword: z.string().optional(),
  newPassword:     z.string().optional().or(z.literal("")),
})

export type LoginInput         = z.infer<typeof loginSchema>
export type ApplySchoolInput   = z.infer<typeof applySchoolSchema>
export type ApplyParentInput   = z.infer<typeof applyParentSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type UpdateMeInput      = z.infer<typeof updateMeSchema>
