import { env } from "../lib/env.js"
import { badRequest, notFound } from "../lib/http-error.js"
import { approvedEmail, rejectedEmail, sendMailSafely } from "../lib/mailer.js"
import { toNumber } from "../lib/money.js"
import { notifyUser } from "../lib/notify.js"
import { hashPassword } from "../lib/password.js"
import { prisma } from "../lib/prisma.js"
import { requireSchoolId } from "../lib/scope.js"
import type { AccessTokenPayload } from "../lib/tokens.js"
import type { CreateParentInput } from "../validators/records.js"

const parentInclude = {
  user:     { select: { id: true, name: true, email: true, createdAt: true } },
  children: { select: { id: true, firstName: true, lastName: true } },
} as const

// A parent belongs to a school when at least one of their children is enrolled there.
const inSchool = (schoolId: string) => ({ children: { some: { schoolId } } })

export function listParents(user: AccessTokenPayload) {
  return prisma.parent.findMany({
    where:   inSchool(requireSchoolId(user)),
    include: parentInclude,
    orderBy: { createdAt: "desc" },
  })
}

// A school admin adds a parent directly: the account is approved immediately.
export async function createParent(user: AccessTokenPayload, input: CreateParentInput) {
  const schoolId = requireSchoolId(user)

  if (input.studentIds.length > 0) {
    const found = await prisma.student.count({ where: { id: { in: input.studentIds }, schoolId } })
    if (found !== input.studentIds.length) throw notFound("One or more students were not found in this school")
  }

  const taken = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })
  if (taken) throw badRequest("A user with this email already exists")

  return prisma.parent.create({
    data: {
      phone:    input.phone,
      status:   "APPROVED",
      user:     { create: { name: input.name, email: input.email, password: await hashPassword(input.password), role: "PARENT" } },
      children: { connect: input.studentIds.map((id) => ({ id })) },
    },
    include: parentInclude,
  })
}

// Approve or reject a parent's application, then email and notify them.
export async function setParentStatus(user: AccessTokenPayload, id: string, status: "APPROVED" | "REJECTED") {
  const { count } = await prisma.parent.updateMany({
    where: { id, ...inSchool(requireSchoolId(user)) },
    data:  { status },
  })
  if (count === 0) throw notFound("Parent not found")

  const parent = await prisma.parent.findUniqueOrThrow({ where: { id }, include: parentInclude })

  if (status === "APPROVED") {
    await sendMailSafely(
      parent.user.email,
      "Your TSMS parent account has been approved",
      approvedEmail({
        title:    "Your parent account application has been approved. You can now sign in with the email and password you chose.",
        loginUrl: `${env.APP_URL}/auth/signin`,
      }),
    )
  } else {
    await sendMailSafely(
      parent.user.email,
      "Your TSMS parent application update",
      rejectedEmail({
        title: "Your parent account application was not approved. Please contact your school administrator for more information.",
      }),
    )
  }

  await notifyUser(parent.user.id, {
    title: status === "APPROVED" ? "Application approved" : "Application update",
    body:  status === "APPROVED"
      ? "Your parent account application has been approved. You can now sign in."
      : "Your parent account application was not approved. Please contact your school administrator.",
  })

  return parent
}

export async function deleteParent(user: AccessTokenPayload, id: string) {
  const parent = await prisma.parent.findFirst({
    where:  { id, ...inSchool(requireSchoolId(user)) },
    select: { userId: true },
  })
  if (!parent) throw notFound("Parent not found")
  await prisma.user.delete({ where: { id: parent.userId } })
}

// Everything the parent portal shows: each child with class, approved marks,
// discipline records and fee account.
export async function getOwnFamily(userId: string) {
  const parent = await prisma.parent.findUnique({
    where:   { userId },
    include: {
      user:     { select: { id: true, name: true, email: true } },
      children: {
        orderBy: { firstName: "asc" },
        include: {
          class: { select: { id: true, name: true, grade: true } },
          marks: {
            where:   { status: "APPROVED" },
            include: {
              subject: { select: { id: true, name: true, code: true } },
              teacher: { select: { id: true, user: { select: { name: true } } } },
            },
            orderBy: [{ year: "desc" }, { term: "asc" }],
          },
          disciplineRecords: {
            include: { teacher: { select: { user: { select: { name: true } } } } },
            orderBy: { date: "desc" },
          },
          fee: { include: { items: true } },
        },
      },
    },
  })
  if (!parent) throw notFound("Parent record not found")

  const { children, ...rest } = parent
  return {
    ...rest,
    students: children.map(({ disciplineRecords, fee, ...child }) => ({
      ...child,
      discipline: disciplineRecords.map(({ teacher, ...rec }) => ({ ...rec, recordedBy: teacher?.user.name ?? "School" })),
      fee: fee
        ? { ...fee, paid: toNumber(fee.paid), items: fee.items.map((i) => ({ ...i, amount: toNumber(i.amount) })) }
        : null,
    })),
  }
}
