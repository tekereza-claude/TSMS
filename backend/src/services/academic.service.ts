// Teachers, classes, subjects and students. Every function takes the caller
// and limits reads and writes to the caller's school; super admins (who have
// no school) can read across schools.

import type { Prisma } from "../generated/prisma/client.js"
import { generateAdmissionCode } from "../lib/codes.js"
import { badRequest, forbidden, notFound } from "../lib/http-error.js"
import { hashPassword } from "../lib/password.js"
import { prisma } from "../lib/prisma.js"
import { getParent, getTeacher, requireSchoolId } from "../lib/scope.js"
import type { AccessTokenPayload } from "../lib/tokens.js"
import type {
  CreateClassInput, CreateStudentInput, CreateSubjectInput, CreateTeacherInput,
  UpdateClassInput, UpdateStudentInput, UpdateSubjectInput, UpdateTeacherInput,
} from "../validators/academic.js"

// Reads: a super admin sees everything, everyone else only their school.
const schoolFilter = (user: AccessTokenPayload) =>
  user.role === "SUPER_ADMIN" ? {} : { schoolId: requireSchoolId(user) }

const teacherSummary = { select: { id: true, user: { select: { id: true, name: true, email: true } } } } as const
const classSummary   = { select: { id: true, name: true, grade: true } } as const

// A teacher or class id given in a request must belong to the same school.
async function assertTeacherInSchool(teacherId: string | null | undefined, schoolId: string) {
  if (!teacherId) return
  const found = await prisma.teacher.findFirst({ where: { id: teacherId, schoolId }, select: { id: true } })
  if (!found) throw badRequest("Teacher not found in this school")
}

async function assertClassInSchool(classId: string | null | undefined, schoolId: string) {
  if (!classId) return
  const found = await prisma.class.findFirst({ where: { id: classId, schoolId }, select: { id: true } })
  if (!found) throw badRequest("Class not found in this school")
}

async function assertEmailFree(email: string, exceptUserId?: string) {
  const taken = await prisma.user.findFirst({
    where:  { email, ...(exceptUserId ? { id: { not: exceptUserId } } : {}) },
    select: { id: true },
  })
  if (taken) throw badRequest("A user with this email already exists")
}

// ─── Teachers ────────────────────────────────────────────────────────────────

const teacherInclude = {
  user:    { select: { id: true, name: true, email: true, createdAt: true } },
  classes: classSummary,
} as const

export function listTeachers(user: AccessTokenPayload) {
  return prisma.teacher.findMany({
    where:   schoolFilter(user),
    include: teacherInclude,
    orderBy: { user: { name: "asc" } },
  })
}

export async function getTeacherById(user: AccessTokenPayload, id: string) {
  const teacher = await prisma.teacher.findFirst({ where: { id, ...schoolFilter(user) }, include: teacherInclude })
  if (!teacher) throw notFound("Teacher not found")
  return teacher
}

export async function createTeacher(user: AccessTokenPayload, input: CreateTeacherInput) {
  const schoolId = requireSchoolId(user)
  await assertEmailFree(input.email)
  const password = await hashPassword(input.password)

  return prisma.teacher.create({
    data: {
      school: { connect: { id: schoolId } },
      user:   { create: { name: input.name, email: input.email, password, role: "TEACHER" } },
    },
    include: teacherInclude,
  })
}

export async function updateTeacher(user: AccessTokenPayload, id: string, input: UpdateTeacherInput) {
  const teacher = await getTeacherById(user, id)
  if (input.email) await assertEmailFree(input.email, teacher.userId)
  await prisma.user.update({ where: { id: teacher.userId }, data: input })
  return getTeacherById(user, id)
}

// Removes the teacher's account. Their classes and subjects become unassigned;
// marks and discipline records they entered are kept.
export async function deleteTeacher(user: AccessTokenPayload, id: string) {
  const teacher = await getTeacherById(user, id)
  await prisma.user.delete({ where: { id: teacher.userId } })
}

// ─── Classes ─────────────────────────────────────────────────────────────────

export async function listClasses(user: AccessTokenPayload) {
  const where: Prisma.ClassWhereInput = schoolFilter(user)
  // A teacher only sees the classes assigned to them.
  if (user.role === "TEACHER") where.teacherId = (await getTeacher(user.sub)).id

  const classes = await prisma.class.findMany({
    where,
    include: { teacher: teacherSummary, _count: { select: { students: true } } },
    orderBy: [{ grade: "asc" }, { name: "asc" }],
  })
  return classes.map(({ _count, ...c }) => ({ ...c, studentCount: _count.students }))
}

export async function getClass(user: AccessTokenPayload, id: string) {
  const where: Prisma.ClassWhereInput = { id, schoolId: requireSchoolId(user) }
  if (user.role === "TEACHER") where.teacherId = (await getTeacher(user.sub)).id

  const cls = await prisma.class.findFirst({
    where,
    include: {
      teacher:  teacherSummary,
      students: { orderBy: [{ firstName: "asc" }, { lastName: "asc" }] },
    },
  })
  if (!cls) throw notFound("Class not found")
  return cls
}

export async function createClass(user: AccessTokenPayload, input: CreateClassInput) {
  const schoolId = requireSchoolId(user)
  await assertTeacherInSchool(input.teacherId, schoolId)
  return prisma.class.create({ data: { ...input, schoolId } })
}

export async function updateClass(user: AccessTokenPayload, id: string, input: UpdateClassInput) {
  const schoolId = requireSchoolId(user)
  await assertTeacherInSchool(input.teacherId, schoolId)
  const { count } = await prisma.class.updateMany({ where: { id, schoolId }, data: input })
  if (count === 0) throw notFound("Class not found")
  return prisma.class.findUniqueOrThrow({ where: { id } })
}

// Students in the class stay enrolled at the school, without a class.
export async function deleteClass(user: AccessTokenPayload, id: string) {
  const { count } = await prisma.class.deleteMany({ where: { id, schoolId: requireSchoolId(user) } })
  if (count === 0) throw notFound("Class not found")
}

// ─── Subjects ────────────────────────────────────────────────────────────────

async function assertSubjectCodeFree(schoolId: string, code: string, exceptId?: string) {
  const taken = await prisma.subject.findFirst({
    where:  { schoolId, code, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  })
  if (taken) throw badRequest("A subject with this code already exists")
}

export async function listSubjects(user: AccessTokenPayload) {
  const where: Prisma.SubjectWhereInput = schoolFilter(user)
  // A teacher only sees the subjects assigned to them.
  if (user.role === "TEACHER") where.teacherId = (await getTeacher(user.sub)).id

  return prisma.subject.findMany({ where, include: { teacher: teacherSummary }, orderBy: { name: "asc" } })
}

export async function createSubject(user: AccessTokenPayload, input: CreateSubjectInput) {
  const schoolId = requireSchoolId(user)
  await assertSubjectCodeFree(schoolId, input.code)
  await assertTeacherInSchool(input.teacherId, schoolId)
  return prisma.subject.create({ data: { ...input, schoolId }, include: { teacher: teacherSummary } })
}

export async function updateSubject(user: AccessTokenPayload, id: string, input: UpdateSubjectInput) {
  const schoolId = requireSchoolId(user)
  if (input.code) await assertSubjectCodeFree(schoolId, input.code, id)
  await assertTeacherInSchool(input.teacherId, schoolId)
  const { count } = await prisma.subject.updateMany({ where: { id, schoolId }, data: input })
  if (count === 0) throw notFound("Subject not found")
  return prisma.subject.findUniqueOrThrow({ where: { id }, include: { teacher: teacherSummary } })
}

// Refused (409) while the subject has marks, so grades are never lost by accident.
export async function deleteSubject(user: AccessTokenPayload, id: string) {
  const { count } = await prisma.subject.deleteMany({ where: { id, schoolId: requireSchoolId(user) } })
  if (count === 0) throw notFound("Subject not found")
}

// ─── Students ────────────────────────────────────────────────────────────────

export async function listStudents(user: AccessTokenPayload) {
  const where: Prisma.StudentWhereInput = schoolFilter(user)
  // A teacher only sees students in the classes assigned to them.
  if (user.role === "TEACHER") where.class = { teacherId: (await getTeacher(user.sub)).id }

  return prisma.student.findMany({
    where,
    include: { class: classSummary },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  })
}

// One student with their marks. Admins: own school. Teachers: own classes.
// Parents: own children, approved marks only.
export async function getStudent(user: AccessTokenPayload, id: string) {
  const where: Prisma.StudentWhereInput = { id }
  if (user.role === "SCHOOL_ADMIN") where.schoolId = requireSchoolId(user)
  if (user.role === "TEACHER") where.class = { teacherId: (await getTeacher(user.sub)).id }
  if (user.role === "PARENT") {
    const parent = await getParent(user.sub)
    if (!parent.childIds.includes(id)) throw forbidden()
  }

  const student = await prisma.student.findFirst({
    where,
    include: {
      class: classSummary,
      marks: {
        where:   user.role === "PARENT" ? { status: "APPROVED" } : {},
        include: {
          subject: { select: { id: true, name: true, code: true } },
          teacher: { select: { id: true, user: { select: { name: true } } } },
        },
        orderBy: [{ year: "desc" }, { term: "asc" }],
      },
    },
  })
  if (!student) throw notFound("Student not found")
  return student
}

async function assertStudentEmailFree(email: string | null | undefined, exceptId?: string) {
  if (!email) return
  const taken = await prisma.student.findFirst({
    where:  { email, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  })
  if (taken) throw badRequest("A student with this email already exists")
}

export async function createStudent(user: AccessTokenPayload, input: CreateStudentInput) {
  const schoolId = requireSchoolId(user)
  await assertClassInSchool(input.classId, schoolId)
  await assertStudentEmailFree(input.email)

  return prisma.student.create({
    data: {
      ...input,
      profilePicture: input.profilePicture || null,
      schoolId,
      admissionCode: await generateAdmissionCode(),
    },
    include: { class: classSummary },
  })
}

export async function updateStudent(user: AccessTokenPayload, id: string, input: UpdateStudentInput) {
  const schoolId = requireSchoolId(user)
  await assertClassInSchool(input.classId, schoolId)
  await assertStudentEmailFree(input.email, id)
  const { count } = await prisma.student.updateMany({ where: { id, schoolId }, data: input })
  if (count === 0) throw notFound("Student not found")
  return prisma.student.findUniqueOrThrow({ where: { id }, include: { class: classSummary } })
}

// Deletes the student with their marks, fee account and discipline records.
export async function deleteStudent(user: AccessTokenPayload, id: string) {
  const { count } = await prisma.student.deleteMany({ where: { id, schoolId: requireSchoolId(user) } })
  if (count === 0) throw notFound("Student not found")
}
