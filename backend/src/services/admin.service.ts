import { notFound } from "../lib/http-error.js"
import { toNumber } from "../lib/money.js"
import { prisma } from "../lib/prisma.js"
import type { CreatePaymentInput } from "../validators/school.js"

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS   = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DAY_MS   = 24 * 60 * 60 * 1000

// Platform dashboard for the super admin: counts, school table, revenue and growth series.
export async function overview() {
  const [schools, subs, payments, studentCounts] = await Promise.all([
    prisma.school.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.subscription.findMany(),
    prisma.payment.findMany({ orderBy: { date: "desc" }, select: { amount: true, currency: true, date: true } }),
    prisma.student.groupBy({ by: ["schoolId"], _count: { _all: true } }),
  ])

  const planBySchool     = new Map(subs.map((s) => [s.schoolId, s.plan]))
  const studentsBySchool = new Map(studentCounts.map((s) => [s.schoolId, s._count._all]))
  const paid             = payments.map((p) => ({ amount: toNumber(p.amount), time: p.date.getTime(), date: p.date }))

  const statusBreakdown = { APPROVED: 0, PENDING: 0, SUSPENDED: 0, REJECTED: 0 }
  for (const s of schools) statusBreakdown[s.status]++

  const now        = new Date()
  const year       = now.getFullYear()
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const sumBetween = (start: number, end: number) =>
    paid.filter((p) => p.time >= start && p.time < end).reduce((a, p) => a + p.amount, 0)
  const sumMonth = (y: number, m: number) =>
    paid.filter((p) => p.date.getFullYear() === y && p.date.getMonth() === m).reduce((a, p) => a + p.amount, 0)

  const last7 = Array.from({ length: 7 }, (_, k) => {
    const d = new Date(now)
    d.setDate(now.getDate() - (6 - k))
    const start = startOfDay(d)
    return { label: WEEKDAYS[d.getDay()], revenue: sumBetween(start, start + DAY_MS) }
  })

  const last30 = Array.from({ length: 4 }, (_, k) => {
    const w      = 3 - k
    const endRef = new Date(now)
    endRef.setDate(now.getDate() - w * 7)
    const end = startOfDay(endRef) + DAY_MS
    return { label: `Week ${4 - w}`, revenue: sumBetween(end - 7 * DAY_MS, end) }
  })

  return {
    stats: {
      totalSchools:        schools.length,
      approvedSchools:     statusBreakdown.APPROVED,
      pendingSchools:      statusBreakdown.PENDING,
      suspendedSchools:    statusBreakdown.SUSPENDED,
      totalStudents:       studentCounts.reduce((a, s) => a + s._count._all, 0),
      activeSubscriptions: subs.filter((s) => s.status === "ACTIVE").length,
      monthlyRevenue:      sumMonth(year, now.getMonth()),
      currency:            payments[0]?.currency ?? "USD",
    },
    statusBreakdown,
    schools: schools.map((s) => ({
      id:        s.id,
      name:      s.name,
      email:     s.email,
      status:    s.status,
      createdAt: s.createdAt,
      plan:      planBySchool.get(s.id) ?? "FREE",
      students:  studentsBySchool.get(s.id) ?? 0,
    })),
    revenue: {
      "7days":  last7,
      "30days": last30,
      year:     MONTHS.map((label, m) => ({ label, revenue: sumMonth(year, m) })),
    },
    growth: MONTHS.map((label, m) => ({
      label,
      registering: schools.filter((s) => s.createdAt.getFullYear() === year && s.createdAt.getMonth() === m).length,
    })),
  }
}

// ─── Payments (recorded manually; there is no payment gateway) ───────────────

const paymentInclude = { school: { select: { id: true, name: true, email: true } } } as const

function formatPayment<T extends { amount: { toString(): string } }>(p: T) {
  return { ...p, amount: toNumber(p.amount) }
}

export async function listPayments(schoolId?: string) {
  const payments = await prisma.payment.findMany({
    where:   schoolId ? { schoolId } : {},
    include: paymentInclude,
    orderBy: { date: "desc" },
  })
  return payments.map(formatPayment)
}

export async function createPayment(recordedBy: string, input: CreatePaymentInput) {
  const school = await prisma.school.findUnique({ where: { id: input.schoolId }, select: { id: true } })
  if (!school) throw notFound("School not found")

  const payment = await prisma.payment.create({
    data: {
      schoolId:  input.schoolId,
      amount:    input.amount,
      currency:  input.currency ?? "USD",
      date:      input.date ? new Date(input.date) : undefined,
      method:    input.method,
      note:      input.note,
      recordedBy,
    },
    include: paymentInclude,
  })
  return formatPayment(payment)
}
