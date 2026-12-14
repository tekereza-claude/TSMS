// Demo data for local development: one sign-in for every role, plus enough
// school data (classes, subjects, students, marks, fees, discipline, messages)
// that every dashboard has something to show.
//
//   npm run db:seed:demo
//
// Running it again wipes the previous demo data and recreates it. It only
// touches the accounts and schools listed below (all on the @tsms.demo domain)
// and refuses to run when NODE_ENV=production.

import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import * as argon2 from "argon2"
import { PrismaClient } from "../src/generated/prisma/client.js"

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to load demo data with NODE_ENV=production")
  process.exit(1)
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

const PASSWORD = process.env.DEMO_PASSWORD || "Demo@12345"
const YEAR     = String(new Date().getFullYear())

const SCHOOL_EMAIL         = "office@kigali-academy.tsms.demo"
const PENDING_SCHOOL_EMAIL = "office@hilltop.tsms.demo"

const ACCOUNTS = {
  superAdmin:    { email: "superadmin@tsms.demo",     name: "Demo Super Admin" },
  schoolAdmin:   { email: "schooladmin@tsms.demo",    name: "Aline Uwase" },
  teacher:       { email: "teacher@tsms.demo",        name: "Eric Habimana" },
  teacher2:      { email: "teacher2@tsms.demo",       name: "Claudine Mukamana" },
  parent:        { email: "parent@tsms.demo",         name: "Jean Bosco Niyonzima" },
  pendingParent: { email: "pending-parent@tsms.demo", name: "Diane Ingabire" },
  pendingAdmin:  { email: "pending-admin@tsms.demo",  name: "Patrick Mugisha" },
}

// Deterministic "random" numbers so every run produces the same marks.
function score(seed: number, min: number, max: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return Math.round(min + (x - Math.floor(x)) * (max - min))
}

async function wipePreviousDemo() {
  // Deleting the schools cascades to staff links, classes, students, marks,
  // fees, discipline, conversations and payments. Marks go first: a subject
  // with marks is protected from deletion (onDelete: Restrict).
  await prisma.mark.deleteMany({ where: { student: { school: { email: { in: [SCHOOL_EMAIL, PENDING_SCHOOL_EMAIL] } } } } })
  await prisma.school.deleteMany({ where: { email: { in: [SCHOOL_EMAIL, PENDING_SCHOOL_EMAIL] } } })
  await prisma.user.deleteMany({ where: { email: { in: Object.values(ACCOUNTS).map((a) => a.email) } } })
}

async function main() {
  await wipePreviousDemo()
  const password = await argon2.hash(PASSWORD)
  const user = (key: keyof typeof ACCOUNTS, role: "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "PARENT") =>
    prisma.user.create({ data: { ...ACCOUNTS[key], password, role } })

  // ── Super admin ────────────────────────────────────────────────────────────
  const superAdmin = await user("superAdmin", "SUPER_ADMIN")

  // ── Approved school with its admin ─────────────────────────────────────────
  const school = await prisma.school.create({
    data: {
      name: "Kigali Demo Academy",
      email: SCHOOL_EMAIL,
      address: "KG 11 Ave, Kigali",
      phone: "+250 700 000 000",
      status: "APPROVED",
      currentTerm: "Term 2",
      subscription: { create: { plan: "PAID", status: "ACTIVE" } },
    },
  })
  const adminUser = await user("schoolAdmin", "SCHOOL_ADMIN")
  await prisma.schoolAdmin.create({ data: { userId: adminUser.id, schoolId: school.id } })

  // A second school still waiting for approval, for the super admin's queue.
  const pendingSchool = await prisma.school.create({
    data: { name: "Hilltop Demo School", email: PENDING_SCHOOL_EMAIL, address: "Musanze", status: "PENDING" },
  })
  const pendingAdmin = await user("pendingAdmin", "SCHOOL_ADMIN")
  await prisma.schoolAdmin.create({ data: { userId: pendingAdmin.id, schoolId: pendingSchool.id } })

  await prisma.payment.create({
    data: { schoolId: school.id, amount: 120, currency: "USD", method: "Bank transfer", note: "Demo payment", recordedBy: superAdmin.id },
  })

  // ── Teachers, classes, subjects ────────────────────────────────────────────
  const t1User = await user("teacher", "TEACHER")
  const t2User = await user("teacher2", "TEACHER")
  const t1 = await prisma.teacher.create({ data: { userId: t1User.id, schoolId: school.id } })
  const t2 = await prisma.teacher.create({ data: { userId: t2User.id, schoolId: school.id } })

  const s1 = await prisma.class.create({ data: { name: "S1 A", grade: "Senior 1", schoolId: school.id, teacherId: t1.id } })
  const s2 = await prisma.class.create({ data: { name: "S2 B", grade: "Senior 2", schoolId: school.id, teacherId: t2.id } })

  const subjects = await Promise.all(
    [
      { name: "Mathematics", code: "MATH", teacherId: t1.id },
      { name: "English",     code: "ENG",  teacherId: t1.id },
      { name: "Physics",     code: "PHY",  teacherId: t2.id },
      { name: "Kinyarwanda", code: "KIN",  teacherId: t2.id },
      { name: "Biology",     code: "BIO",  teacherId: t2.id },
    ].map((s) => prisma.subject.create({ data: { ...s, schoolId: school.id } })),
  )

  // ── Students ───────────────────────────────────────────────────────────────
  const roster: [string, string, string, typeof s1][] = [
    ["Kevin",   "Niyonzima", "DEMOKV01", s1],
    ["Grace",   "Uwimana",   "DEMOGR02", s1],
    ["Samuel",  "Mugabo",    "DEMOSM03", s1],
    ["Ange",    "Iradukunda","DEMOAN04", s1],
    ["Divine",  "Niyonzima", "DEMODV05", s2],
    ["Yves",    "Hakizimana","DEMOYV06", s2],
    ["Sandrine","Umutoni",   "DEMOSN07", s2],
    ["Olivier", "Nshimiyimana","DEMOOL08", s2],
  ]
  const students = []
  for (const [firstName, lastName, admissionCode, cls] of roster) {
    students.push(
      await prisma.student.create({
        data: { firstName, lastName, admissionCode, schoolId: school.id, classId: cls.id },
      }),
    )
  }

  // ── Parents: one approved (two children), one waiting for approval ─────────
  const parentUser = await user("parent", "PARENT")
  await prisma.parent.create({
    data: {
      userId: parentUser.id, phone: "+250 788 000 001", status: "APPROVED",
      children: { connect: [{ id: students[0].id }, { id: students[4].id }] },
    },
  })
  const pendingParentUser = await user("pendingParent", "PARENT")
  await prisma.parent.create({
    data: {
      userId: pendingParentUser.id, phone: "+250 788 000 002", status: "PENDING",
      children: { connect: [{ id: students[1].id }] },
    },
  })

  // ── Marks: Term 1 approved for everyone; Term 2 Maths for S1 A pending ─────
  const marks = []
  students.forEach((st, i) => {
    subjects.forEach((sub, j) => {
      const test = score(i * 10 + j, 22, 48)
      const exam = score(i * 10 + j + 100, 20, 49)
      marks.push({
        studentId: st.id, subjectId: sub.id, teacherId: sub.teacherId,
        test, exam, score: test + exam, term: "Term 1", year: YEAR, status: "APPROVED" as const,
      })
    })
  })
  const maths = subjects[0]
  students.filter((st) => st.classId === s1.id).forEach((st, i) => {
    const test = score(i + 500, 25, 47)
    const exam = score(i + 600, 25, 48)
    marks.push({
      studentId: st.id, subjectId: maths.id, teacherId: t1.id,
      test, exam, score: test + exam, term: "Term 2", year: YEAR, status: "PENDING" as const,
    })
  })
  await prisma.mark.createMany({ data: marks })

  // ── Fees ───────────────────────────────────────────────────────────────────
  for (const [i, st] of students.entries()) {
    await prisma.fee.create({
      data: {
        studentId: st.id, schoolId: school.id, currency: "RWF", dueDate: `${YEAR}-09-30`,
        paid: [150000, 90000, 0, 60000][i % 4],
        items: {
          create: [
            { item: "Tuition",      amount: 120000, term: "Term 1" },
            { item: "Meals",        amount: 30000,  term: "Term 1" },
            { item: "Tuition",      amount: 120000, term: "Term 2" },
          ],
        },
      },
    })
  }

  // ── Discipline ─────────────────────────────────────────────────────────────
  await prisma.disciplineRecord.createMany({
    data: [
      { studentId: students[0].id, schoolId: school.id, teacherId: t1.id, type: "MERIT",   category: "Helping classmates", points: 5,  note: "Helped organise the science fair." },
      { studentId: students[0].id, schoolId: school.id, teacherId: t1.id, type: "DEMERIT", category: "Late to class",      points: -2, actionTaken: "Verbal warning" },
      { studentId: students[4].id, schoolId: school.id, teacherId: t2.id, type: "MERIT",   category: "Top of the class",   points: 10 },
      { studentId: students[2].id, schoolId: school.id, teacherId: t1.id, type: "DEMERIT", category: "Missing homework",   points: -3 },
    ],
  })

  // ── Messages between the school admin and the parent / a teacher ──────────
  const now = Date.now()
  const parentChat = await prisma.conversation.create({
    data: {
      schoolId: school.id, withRole: "PARENT", withUserId: parentUser.id,
      lastMessageAt: new Date(now - 60_000), lastMessagePreview: "Thank you, we will follow up at home.",
      lastMessageSenderRole: "PARENT", otherLastReadAt: new Date(now - 60_000),
    },
  })
  await prisma.message.createMany({
    data: [
      { conversationId: parentChat.id, senderRole: "SCHOOL_ADMIN", senderUserId: adminUser.id, body: "Hello, Kevin's Term 1 report is now available.", createdAt: new Date(now - 3_600_000) },
      { conversationId: parentChat.id, senderRole: "PARENT",       senderUserId: parentUser.id, body: "Thank you, we will follow up at home.",          createdAt: new Date(now - 60_000) },
    ],
  })
  const teacherChat = await prisma.conversation.create({
    data: {
      schoolId: school.id, withRole: "TEACHER", withUserId: t1User.id,
      lastMessageAt: new Date(now - 7_200_000), lastMessagePreview: "Please upload the Term 2 Mathematics marks by Friday.",
      lastMessageSenderRole: "SCHOOL_ADMIN", adminLastReadAt: new Date(now - 7_200_000),
    },
  })
  await prisma.message.create({
    data: { conversationId: teacherChat.id, senderRole: "SCHOOL_ADMIN", senderUserId: adminUser.id, body: "Please upload the Term 2 Mathematics marks by Friday.", createdAt: new Date(now - 7_200_000) },
  })

  // ── Notifications ──────────────────────────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { userId: parentUser.id, title: "Marks approved", body: `Term 1 ${YEAR} marks are now available.` },
      { userId: parentUser.id, title: "New message",    body: "Kigali Demo Academy sent you a message.", read: true },
      { userId: t1User.id,     title: "New message",    body: "The school admin sent you a message." },
      { userId: adminUser.id,  title: "Marks awaiting approval", body: "Eric Habimana submitted Term 2 Mathematics marks for S1 A." },
    ],
  })

  console.info(`\nDemo data loaded. Every account uses the password: ${PASSWORD}\n`)
  console.table([
    { role: "Super admin",  email: ACCOUNTS.superAdmin.email,  dashboard: "/super-admin" },
    { role: "School admin", email: ACCOUNTS.schoolAdmin.email, dashboard: "/school-admin" },
    { role: "Teacher",      email: ACCOUNTS.teacher.email,     dashboard: "/teacher" },
    { role: "Teacher",      email: ACCOUNTS.teacher2.email,    dashboard: "/teacher" },
    { role: "Parent",       email: ACCOUNTS.parent.email,      dashboard: "/parent" },
  ])
  console.info("Also created (cannot sign in until approved): pending-admin@tsms.demo, pending-parent@tsms.demo")
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
