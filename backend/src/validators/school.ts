import { z } from "zod"
import { TERM_ORDER } from "../lib/terms.js"
import { clearableText, email, id, optionalText, requiredText } from "./common.js"

export const createSchoolSchema = z.object({
  name:    requiredText("name"),
  email:   email("email"),
  address: optionalText(),
  phone:   optionalText(60),
})

// Only these fields can be changed; anything else in the body is ignored.
export const updateSchoolSchema = z.object({
  name:    requiredText("name").optional(),
  email:   email("email").optional(),
  address: clearableText(),
  phone:   clearableText(60),
  status:  z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]).optional(),
})

export const setTermSchema = z.object({
  currentTerm: z.enum(TERM_ORDER, `currentTerm must be one of: ${TERM_ORDER.join(", ")}`),
})

export const publicStudentsQuery = z.object({
  schoolId: id("schoolId"),
})

export const createPaymentSchema = z.object({
  schoolId: id("schoolId"),
  amount:   z.number({ error: "amount must be a positive number" }).positive("amount must be a positive number"),
  currency: optionalText(10),
  date:     z.iso.datetime({ offset: true }).or(z.iso.date()).optional(),
  method:   optionalText(60),
  note:     optionalText(500),
})

export const paymentsQuery = z.object({
  schoolId: id("schoolId").optional(),
})

export type UpdateSchoolInput  = z.infer<typeof updateSchoolSchema>
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>
