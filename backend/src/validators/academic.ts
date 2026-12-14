import { z } from "zod"
import { clearableId, clearableText, email, password, picture, requiredText } from "./common.js"

export const createTeacherSchema = z.object({
  name:     requiredText("name"),
  email:    email("email"),
  password,
})

export const updateTeacherSchema = z.object({
  name:  requiredText("name").optional(),
  email: email("email").optional(),
})

export const createClassSchema = z.object({
  name:      requiredText("name", 100),
  grade:     requiredText("grade", 50),
  teacherId: clearableId("teacherId"),
})

export const updateClassSchema = z.object({
  name:      requiredText("name", 100).optional(),
  grade:     requiredText("grade", 50).optional(),
  teacherId: clearableId("teacherId"),
})

export const createSubjectSchema = z.object({
  name:      requiredText("name", 100),
  code:      requiredText("code", 20).transform((c) => c.toUpperCase()),
  teacherId: clearableId("teacherId"),
})

export const updateSubjectSchema = z.object({
  name:      requiredText("name", 100).optional(),
  code:      requiredText("code", 20).transform((c) => c.toUpperCase()).optional(),
  teacherId: clearableId("teacherId"),
})

const studentEmail = z
  .union([email("email"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v || null))

export const createStudentSchema = z.object({
  firstName:      requiredText("firstName", 100),
  lastName:       requiredText("lastName", 100),
  email:          studentEmail,
  classId:        clearableId("classId"),
  profilePicture: picture.optional().nullable(),
})

export const updateStudentSchema = z.object({
  firstName:      requiredText("firstName", 100).optional(),
  lastName:       requiredText("lastName", 100).optional(),
  email:          studentEmail,
  classId:        clearableId("classId"),
  profilePicture: clearableText(4_000_000),
})

export type CreateTeacherInput = z.infer<typeof createTeacherSchema>
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>
export type CreateClassInput   = z.infer<typeof createClassSchema>
export type UpdateClassInput   = z.infer<typeof updateClassSchema>
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>
export type CreateStudentInput = z.infer<typeof createStudentSchema>
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>
