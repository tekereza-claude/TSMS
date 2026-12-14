// Fee accounts and discipline (merit/demerit) records.

import type { Prisma } from "../generated/prisma/client.js"
import { HttpError, forbidden, notFound } from "../lib/http-error.js"
import { toNumber } from "../lib/money.js"
import { prisma } from "../lib/prisma.js"
import { getParent, getTeacher, requireSchoolId } from "../lib/scope.js"
import type { AccessTokenPayload } from "../lib/tokens.js"
import type { CreateDisciplineInput, UpsertFeeInput } from "../validators/records.js"

// ─── Fees ────────────────────────────────────────────────────────────────────

const feeInclude = {
  items:   true,
  student: { select: { id: true, firstName: true, lastName: true } },
} as const

type FeeRow = Prisma.FeeGetPayload<{ include: typeof feeInclude }>

function formatFee(fee: FeeRow | null) {
  if (!fee) return null
  const items = fee.items.map((i) => ({ ...i, amount: toNumber(i.amount) }))
  const total = items.reduce((a, i) => a + i.amount, 0)
  const paid  = toNumber(fee.paid)
  return { ...fee, items, paid, total, balance: total - paid }
}

// PARENT: one of their children (studentId required).
// SCHOOL_ADMIN: their school, one student or all. SUPER_ADMIN: any.
export async function getFees(user: AccessTokenPayload, studentId?: string) {
  if (user.role === "PARENT") {
    if (!studentId) throw new HttpError(400, "studentId is required for parent queries")
    const parent = await getParent(user.sub)
    if (!parent.childIds.includes(studentId)) throw forbidden()
    return formatFee(await prisma.fee.findUnique({ where: { studentId }, include: feeInclude }))
  }

  const where: Prisma.FeeWhereInput = user.role === "SCHOOL_ADMIN" ? { schoolId: requireSchoolId(user) } : {}
  if (studentId) {
    return formatFee(await prisma.fee.findFirst({ where: { ...where, studentId }, include: feeInclude }))
  }
  const fees = await prisma.fee.findMany({ where, include: feeInclude, orderBy: { student: { firstName: "asc" } } })
  return fees.map(formatFee)
}

// Creates or replaces a student's fee account (the item list is replaced as a whole).
export async function upsertFee(user: AccessTokenPayload, input: UpsertFeeInput) {
  const schoolId = requireSchoolId(user)
  const student = await prisma.student.findFirst({ where: { id: input.studentId, schoolId }, select: { id: true } })
  if (!student) throw notFound("Student not found in this school")

  const values = { schoolId, currency: input.currency ?? "RWF", dueDate: input.dueDate ?? null, paid: input.paid }

  const fee = await prisma.$transaction(async (tx) => {
    const saved = await tx.fee.upsert({
      where:  { studentId: input.studentId },
      create: { studentId: input.studentId, ...values },
      update: values,
    })
    await tx.feeItem.deleteMany({ where: { feeId: saved.id } })
    if (input.items.length > 0) {
      await tx.feeItem.createMany({ data: input.items.map((i) => ({ ...i, feeId: saved.id })) })
    }
    return tx.fee.findUniqueOrThrow({ where: { id: saved.id }, include: feeInclude })
  })

  return formatFee(fee)
}

// ─── Discipline ──────────────────────────────────────────────────────────────

const disciplineInclude = {
  student: { select: { id: true, firstName: true, lastName: true } },
  teacher: { select: { id: true, user: { select: { name: true } } } },
} as const

export async function listDiscipline(user: AccessTokenPayload, studentId?: string) {
  const where: Prisma.DisciplineRecordWhereInput = {}

  if (user.role === "PARENT") {
    if (!studentId) throw new HttpError(400, "studentId is required for parent queries")
    const parent = await getParent(user.sub)
    if (!parent.childIds.includes(studentId)) throw forbidden()
  } else if (user.role === "TEACHER") {
    where.student = { class: { teacherId: (await getTeacher(user.sub)).id } }
  } else if (user.role === "SCHOOL_ADMIN") {
    where.schoolId = requireSchoolId(user)
  }
  if (studentId) where.studentId = studentId

  return prisma.disciplineRecord.findMany({ where, include: disciplineInclude, orderBy: { date: "desc" } })
}

// A teacher records a merit or demerit for a student in one of their classes.
// Points are stored signed (merit +, demerit −) so a sum gives net conduct.
export async function createDiscipline(user: AccessTokenPayload, input: CreateDisciplineInput) {
  const teacher = await getTeacher(user.sub)
  const student = await prisma.student.findFirst({
    where:  { id: input.studentId, schoolId: teacher.schoolId, class: { teacherId: teacher.id } },
    select: { id: true },
  })
  if (!student) throw notFound("Student not found in your assigned classes")

  return prisma.disciplineRecord.create({
    data: {
      studentId:   input.studentId,
      schoolId:    teacher.schoolId,
      teacherId:   teacher.id,
      type:        input.type,
      category:    input.category,
      points:      input.type === "MERIT" ? input.points : -input.points,
      note:        input.note,
      actionTaken: input.actionTaken,
      date:        input.date ? new Date(input.date) : undefined,
    },
    include: disciplineInclude,
  })
}
