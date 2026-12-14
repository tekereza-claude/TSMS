// Multi-tenant scoping. Every query a school admin, teacher or parent makes is
// limited to their own school / classes / children through these helpers, so
// a guessed or leaked id from another school returns 404 instead of data.

import type { AccessTokenPayload } from "./tokens.js"
import { badRequest, notFound } from "./http-error.js"
import { prisma } from "./prisma.js"

// School admins and teachers carry their schoolId in the access token.
export function requireSchoolId(user: AccessTokenPayload): string {
  if (!user.schoolId) throw badRequest("No school associated with this account")
  return user.schoolId
}

export async function getTeacher(userId: string) {
  const teacher = await prisma.teacher.findUnique({ where: { userId }, select: { id: true, schoolId: true } })
  if (!teacher) throw notFound("Teacher record not found")
  return teacher
}

// Ids of the students in the classes assigned to a teacher.
export async function teacherStudentIds(teacherId: string): Promise<string[]> {
  const students = await prisma.student.findMany({
    where:  { class: { teacherId } },
    select: { id: true },
  })
  return students.map((s) => s.id)
}

export async function getParent(userId: string) {
  const parent = await prisma.parent.findUnique({
    where:  { userId },
    select: { id: true, children: { select: { id: true, schoolId: true } } },
  })
  if (!parent) throw notFound("Parent record not found")
  return {
    id:       parent.id,
    childIds: parent.children.map((c) => c.id),
    // A parent belongs to the school of their first linked child.
    schoolId: parent.children[0]?.schoolId ?? null,
  }
}

// The school a signed-in admin, teacher or parent belongs to, or null.
export async function ownSchoolId(user: AccessTokenPayload): Promise<string | null> {
  if (user.role === "PARENT") return (await getParent(user.sub)).schoolId
  return user.schoolId ?? null
}
