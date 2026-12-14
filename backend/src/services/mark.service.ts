// Marks flow: a teacher uploads marks (PENDING) → the school admin approves a
// batch (class + subject + term + year) → parents can see them.

import type { Prisma } from "../generated/prisma/client.js"
import { HttpError, forbidden } from "../lib/http-error.js"
import { notifyUsers } from "../lib/notify.js"
import { prisma } from "../lib/prisma.js"
import { getParent, getTeacher, requireSchoolId } from "../lib/scope.js"
import { EXAM_MAX, TEST_MAX, availableTerms } from "../lib/terms.js"
import type { AccessTokenPayload } from "../lib/tokens.js"
import type { ApproveMarksInput, MarksQuery, UploadMarksInput } from "../validators/records.js"

const unprocessable = (message: string) => new HttpError(422, message)

const markInclude = {
  student: { select: { id: true, firstName: true, lastName: true } },
  subject: { select: { id: true, name: true, code: true } },
  teacher: { select: { id: true, user: { select: { name: true } } } },
} as const

export async function listMarks(user: AccessTokenPayload, query: MarksQuery) {
  const where: Prisma.MarkWhereInput = {}
  if (query.term) where.term = query.term
  if (query.year) where.year = query.year

  if (user.role === "PARENT") {
    // Parents: one of their own children, approved marks only.
    if (!query.studentId) throw new HttpError(400, "studentId is required for parent queries")
    const parent = await getParent(user.sub)
    if (!parent.childIds.includes(query.studentId)) throw forbidden()
    where.studentId = query.studentId
    where.status = "APPROVED"
  } else if (user.role === "TEACHER") {
    // Teachers: students in the classes assigned to them.
    const teacher = await getTeacher(user.sub)
    where.student = { class: { teacherId: teacher.id } }
    if (query.studentId) where.studentId = query.studentId
  } else if (user.role === "SCHOOL_ADMIN") {
    where.student = { schoolId: requireSchoolId(user) }
    if (query.studentId) where.studentId = query.studentId
  } else if (query.studentId) {
    where.studentId = query.studentId
  }

  return prisma.mark.findMany({ where, include: markInclude, orderBy: [{ year: "desc" }, { term: "asc" }] })
}

// Saves a batch of marks for the teacher's own students. Each mark is created
// or replaced, and (re)set to PENDING until the school admin approves it.
export async function uploadMarks(user: AccessTokenPayload, { records }: UploadMarksInput) {
  const outOfRange = records.filter((r) => r.test < 0 || r.test > TEST_MAX || r.exam < 0 || r.exam > EXAM_MAX)
  if (outOfRange.length > 0) {
    throw unprocessable(`${outOfRange.length} record(s) have a test or exam mark outside the 0–${TEST_MAX}/0–${EXAM_MAX} range`)
  }

  const teacher = await getTeacher(user.sub)

  const school = await prisma.school.findUniqueOrThrow({ where: { id: teacher.schoolId }, select: { currentTerm: true } })
  const openTerms = availableTerms(school.currentTerm) as string[]
  const notOpen = records.filter((r) => !openTerms.includes(r.term))
  if (notOpen.length > 0) {
    throw unprocessable(`${notOpen.length} record(s) are for a term not open yet — current term is ${school.currentTerm}`)
  }

  const [students, subjects] = await Promise.all([
    prisma.student.findMany({
      where:  { id: { in: [...new Set(records.map((r) => r.studentId))] }, schoolId: teacher.schoolId, class: { teacherId: teacher.id } },
      select: { id: true },
    }),
    prisma.subject.findMany({
      where:  { id: { in: [...new Set(records.map((r) => r.subjectId))] }, schoolId: teacher.schoolId },
      select: { id: true },
    }),
  ])
  const validStudents = new Set(students.map((s) => s.id))
  const validSubjects = new Set(subjects.map((s) => s.id))
  const invalid = records.filter((r) => !validStudents.has(r.studentId) || !validSubjects.has(r.subjectId))
  if (invalid.length > 0) {
    throw unprocessable(`${invalid.length} record(s) reference students or subjects not assigned to you`)
  }

  // If the same student/subject/term/year appears twice, the last one wins.
  const byKey = new Map(records.map((r) => [`${r.studentId}|${r.subjectId}|${r.term}|${r.year}`, r]))

  await prisma.$transaction(
    [...byKey.values()].map((r) => {
      const values = {
        test:      r.test,
        exam:      r.exam,
        score:     r.test + r.exam,
        maxScore:  TEST_MAX + EXAM_MAX,
        teacherId: teacher.id,
        status:    "PENDING" as const,
      }
      return prisma.mark.upsert({
        where:  { studentId_subjectId_term_year: { studentId: r.studentId, subjectId: r.subjectId, term: r.term, year: r.year } },
        create: { studentId: r.studentId, subjectId: r.subjectId, term: r.term, year: r.year, ...values },
        update: values,
      })
    }),
  )

  return { saved: byKey.size }
}

// Pending marks for the admin's school, grouped the way teachers upload them:
// one batch per class + subject + term + year.
export async function listPendingBatches(user: AccessTokenPayload) {
  const pending = await prisma.mark.findMany({
    where:  { status: "PENDING", student: { schoolId: requireSchoolId(user), classId: { not: null } } },
    select: {
      term: true,
      year: true,
      student: { select: { class: { select: { id: true, name: true, grade: true } } } },
      subject: { select: { id: true, name: true, code: true } },
      teacher: { select: { user: { select: { name: true } } } },
    },
  })

  type Batch = {
    classId: string; className: string; grade: string
    subjectId: string; subjectName: string; subjectCode: string
    teacherName: string; term: string; year: string; count: number
  }
  const batches = new Map<string, Batch>()

  for (const m of pending) {
    const cls = m.student.class!
    const key = `${cls.id}|${m.subject.id}|${m.term}|${m.year}`
    const batch = batches.get(key)
    if (batch) {
      batch.count++
    } else {
      batches.set(key, {
        classId:     cls.id,
        className:   cls.name,
        grade:       cls.grade,
        subjectId:   m.subject.id,
        subjectName: m.subject.name,
        subjectCode: m.subject.code,
        teacherName: m.teacher?.user.name ?? "Unknown",
        term:        m.term,
        year:        m.year,
        count:       1,
      })
    }
  }

  return [...batches.values()].sort((a, b) => a.className.localeCompare(b.className))
}

// Releases one batch to parents and tells the parents and the teacher.
export async function approveBatch(user: AccessTokenPayload, input: ApproveMarksInput) {
  const where: Prisma.MarkWhereInput = {
    status:    "PENDING",
    subjectId: input.subjectId,
    term:      input.term,
    year:      input.year,
    student:   { schoolId: requireSchoolId(user), classId: input.classId },
  }

  const pending = await prisma.mark.findMany({ where, select: { id: true, studentId: true, teacher: { select: { userId: true } } } })
  if (pending.length === 0) return { approved: 0 }

  const { count } = await prisma.mark.updateMany({
    where: { id: { in: pending.map((m) => m.id) }, status: "PENDING" },
    data:  { status: "APPROVED" },
  })

  const [subject, cls, parents] = await Promise.all([
    prisma.subject.findUnique({ where: { id: input.subjectId }, select: { name: true } }),
    prisma.class.findUnique({ where: { id: input.classId }, select: { name: true } }),
    prisma.parent.findMany({
      where:  { status: "APPROVED", children: { some: { id: { in: pending.map((m) => m.studentId) } } } },
      select: { userId: true },
    }),
  ])
  const subjectName = subject?.name ?? "a subject"
  const className   = cls?.name ?? "their class"

  await notifyUsers(parents.map((p) => p.userId), {
    title: "New marks released",
    body:  `New ${subjectName} marks for ${input.term} ${input.year} are now available.`,
  })
  await notifyUsers(pending.flatMap((m) => (m.teacher ? [m.teacher.userId] : [])), {
    title: "Marks approved",
    body:  `Your ${subjectName} marks for ${className} (${input.term} ${input.year}) have been approved.`,
  })

  return { approved: count }
}
