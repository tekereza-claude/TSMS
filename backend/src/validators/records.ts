import { z } from "zod"
import { TERM_ORDER } from "../lib/terms.js"
import { email, id, optionalText, password, requiredText } from "./common.js"

// ─── Parents ─────────────────────────────────────────────────────────────────

export const createParentSchema = z
  .object({
    name:       requiredText("name"),
    email:      email("email"),
    password,
    phone:      requiredText("phone", 40),
    studentIds: z.array(id("studentId")).optional(),
    studentId:  id("studentId").optional(), // older clients send a single child
  })
  .transform(({ studentId, studentIds, ...rest }) => ({
    ...rest,
    studentIds: [...new Set(studentIds ?? (studentId ? [studentId] : []))],
  }))

export const parentStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"], "status must be APPROVED or REJECTED"),
})

// ─── Marks ───────────────────────────────────────────────────────────────────

const term = z.enum(TERM_ORDER, `term must be one of: ${TERM_ORDER.join(", ")}`)
const year = z.string().trim().regex(/^\d{4}(\/\d{4})?$/, "year must look like 2026 or 2025/2026")

export const marksQuery = z.object({
  studentId: id("studentId").optional(),
  term:      term.optional(),
  year:      year.optional(),
})

export const uploadMarksSchema = z.object({
  records: z
    .array(
      z.object({
        studentId: id("studentId"),
        subjectId: id("subjectId"),
        test:      z.number({ error: "test must be a number" }),
        exam:      z.number({ error: "exam must be a number" }),
        term,
        year,
      }),
      { error: "records array is required and must not be empty" },
    )
    .min(1, "records array is required and must not be empty")
    .max(5000, "Upload at most 5000 marks at once"),
})

export const approveMarksSchema = z.object({
  classId:   id("classId"),
  subjectId: id("subjectId"),
  term,
  year,
})

// ─── Fees ────────────────────────────────────────────────────────────────────

export const feesQuery = z.object({
  studentId: id("studentId").optional(),
})

export const upsertFeeSchema = z.object({
  studentId: id("studentId"),
  currency:  optionalText(10),
  dueDate:   optionalText(40),
  items: z
    .array(
      z.object({
        item:   requiredText("item", 200),
        amount: z.number({ error: "amount must be a number" }).min(0, "amount cannot be negative"),
        term:   z.string().trim().max(40).default(""),
      }),
    )
    .max(200)
    .default([]),
  paid: z.number().min(0, "paid cannot be negative").default(0),
})

// ─── Discipline ──────────────────────────────────────────────────────────────

export const disciplineQuery = z.object({
  studentId: id("studentId").optional(),
})

export const createDisciplineSchema = z.object({
  studentId: id("studentId"),
  // Accepts "Merit"/"Demerit" (what the web app sends) or MERIT/DEMERIT.
  type: z
    .string()
    .transform((t) => t.toUpperCase())
    .pipe(z.enum(["MERIT", "DEMERIT"], "type must be 'Merit' or 'Demerit'")),
  category:    requiredText("category", 120),
  points:      z.number({ error: "points must be a positive number" }).int("points must be a whole number").positive("points must be a positive number"),
  note:        optionalText(1000),
  actionTaken: optionalText(500),
  date:        z.iso.datetime({ offset: true }).or(z.iso.date()).optional(),
})

export type CreateParentInput     = z.infer<typeof createParentSchema>
export type MarksQuery            = z.infer<typeof marksQuery>
export type UploadMarksInput      = z.infer<typeof uploadMarksSchema>
export type ApproveMarksInput     = z.infer<typeof approveMarksSchema>
export type UpsertFeeInput        = z.infer<typeof upsertFeeSchema>
export type CreateDisciplineInput = z.infer<typeof createDisciplineSchema>
