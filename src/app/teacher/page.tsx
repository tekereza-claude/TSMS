"use client"

import { apiFetch } from "@/lib/api"
import { useSession } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useEffect, useState, useRef, useCallback } from "react"
import {
  UserGroupIcon,
  BookOpenIcon,
  ChartBarIcon,
  ArrowUpTrayIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  DocumentArrowDownIcon,
  EyeIcon,
  ShieldExclamationIcon,
  BellIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline"
import DashboardShell, { Avatar, type QuickAction } from "@/components/dashboard/DashboardShell"
import Drawer from "@/components/dashboard/Drawer"
import ProfileDrawer from "@/components/dashboard/ProfileDrawer"
import { EmptyRow, FilterSelect, RowAction, RowActions, TablePagination, TableToolbar, usePaged } from "@/components/dashboard/table"
import {
  BarChart, FullPageSpinner, IconDot, ListRow, LoadError, Panel, PanelLink, Ring, Spinner,
  StatCard, StatGrid, WelcomeAction, WelcomeCard,
} from "@/components/dashboard/ui"
import MessageThread, { type ThreadMessage } from "@/components/messaging/MessageThread"
import { availableTerms } from "@/lib/terms"

// ─── Types ───────────────────────────────────────────────────────────────────

interface ConversationWithMessages {
  id: string
  otherLastReadAt?: string
  messages: ThreadMessage[]
}

interface Student {
  id: string
  firstName: string
  lastName: string
  email: string
  className?: string
  profilePicture?: string
}

interface Subject {
  id: string
  name: string
  code: string
}

interface Mark {
  studentId: string
  studentName: string
  subject: string
  test: number
  exam: number
  score: number
  maxScore: number
  term: string
  year: string
  status: "PENDING" | "APPROVED"
}

// Raw shapes as returned by the TSMS API (related records nested as objects)
interface RawStudent {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  class?: { name?: string } | null
  profilePicture?: string | null
}

interface RawSubject {
  id: string
  name: string
  code: string
}

interface RawMark {
  id: string
  studentId: string
  student?: { id: string; firstName: string; lastName: string } | null
  subject?: { id: string; name: string; code: string } | null
  test?: number
  exam?: number
  score: number
  maxScore: number
  term: string
  year: string | number
  status?: "PENDING" | "APPROVED"
}

// Test and exam are each marked out of 50 (total 100).
const TEST_MAX = 50
const EXAM_MAX = 50

interface UploadError {
  row: number
  field: string
  message: string
}

// Discipline records (merit/demerit) recorded by the teacher
interface RawDisciplineRec {
  id: string
  student?: { firstName?: string; lastName?: string } | null
  date: string
  type: "MERIT" | "DEMERIT"
  category: string
  points: number
  note?: string | null
  actionTaken?: string | null
}

interface DisciplineItem {
  id: string
  studentName: string
  date: string
  type: "Merit" | "Demerit"
  category: string
  points: number
  note: string
  actionTaken: string
}

interface ParsedRow {
  studentName: string
  subject: string
  test: number
  exam: number
  term: string
  year: string
  valid: boolean
  errors: string[]
}

// ─── API helpers & normalizers ─────────────────────────────────────────────

async function fetchJson(url: string) {
  const res = await apiFetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

// Flatten the API's nested records into the flat shapes the UI renders.
function normalizeStudent(s: RawStudent): Student {
  return {
    id: s.id,
    firstName: s.firstName,
    lastName: s.lastName,
    email: s.email ?? "",
    className: s.class?.name,
    profilePicture: s.profilePicture ?? undefined,
  }
}

function normalizeSubject(s: RawSubject): Subject {
  return { id: s.id, name: s.name, code: s.code }
}

function normalizeDiscipline(d: RawDisciplineRec): DisciplineItem {
  const s = d.student ?? null
  return {
    id: d.id,
    studentName: s ? `${s.firstName ?? ""} ${s.lastName ?? ""}`.trim() : "—",
    date: typeof d.date === "string" ? d.date.slice(0, 10) : String(d.date),
    type: d.type === "MERIT" ? "Merit" : "Demerit",
    category: d.category,
    points: d.points,
    note: d.note ?? "",
    actionTaken: d.actionTaken ?? "",
  }
}

function normalizeMark(m: RawMark): Mark {
  const studentObj = m.student ?? null
  return {
    studentId: m.studentId,
    studentName: studentObj ? `${studentObj.firstName} ${studentObj.lastName}` : "Unknown",
    subject: m.subject?.name ?? "",
    test: m.test ?? 0,
    exam: m.exam ?? 0,
    score: m.score,
    maxScore: m.maxScore,
    term: m.term,
    year: String(m.year),
    status: m.status ?? "PENDING",
  }
}

// ─── Excel Validation Logic ───────────────────────────────────────────────────

const VALID_TERMS = ["Term 1", "Term 2", "Term 3"]

// Strip characters that look invisible/identical in a spreadsheet but break exact
// matching: BOM, zero-width spaces, and non-breaking spaces (collapsed to a regular space).
function cleanCell(s: string): string {
  return s
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .trim()
}

function validateAndParseCSV(
  text: string,
  validStudentNames: string[],
  validSubjects: string[],
  openTerms: string[],
): { rows: ParsedRow[]; globalErrors: string[] } {
  const globalErrors: string[] = []
  // Normalise line endings (Excel on Windows saves CRLF) and strip a leading BOM,
  // which Excel adds when re-saving a downloaded CSV as UTF-8.
  const normalised = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
  const lines = normalised.trim().split("\n").map((l) => l.trim()).filter(Boolean)

  if (lines.length < 2) {
    globalErrors.push("File is empty or missing data rows.")
    return { rows: [], globalErrors }
  }

  // Validate headers
  const headers = lines[0].split(",").map((h) => cleanCell(h).toLowerCase())
  const required = ["student name", "subject", "test", "exam", "term", "year"]
  const missing = required.filter((r) => !headers.includes(r))
  if (missing.length > 0) {
    globalErrors.push(`Missing required columns: ${missing.join(", ")}`)
    return { rows: [], globalErrors }
  }

  const idx = (col: string) => headers.indexOf(col)

  // Build case-insensitive lookup maps so e.g. "computer science" matches "Computer Science"
  const studentNameMap = new Map(validStudentNames.map((n) => [n.toLowerCase(), n]))
  const subjectMap = new Map(validSubjects.map((s) => [s.toLowerCase(), s]))

  const rows: ParsedRow[] = []
  const seen = new Set<string>()

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => cleanCell(c))
    const errors: string[] = []

    const studentNameRaw = cols[idx("student name")] || ""
    const subjectRaw = cols[idx("subject")] || ""
    const testRaw = cols[idx("test")] || ""
    const examRaw = cols[idx("exam")] || ""
    const term = cols[idx("term")] || ""
    const year = cols[idx("year")] || ""

    // Resolve to canonical casing from DB
    const studentName = studentNameMap.get(studentNameRaw.toLowerCase()) ?? studentNameRaw
    const subject = subjectMap.get(subjectRaw.toLowerCase()) ?? subjectRaw

    // Student must exist in class
    if (!studentNameRaw) {
      errors.push("Student name is required")
    } else if (!studentNameMap.has(studentNameRaw.toLowerCase())) {
      errors.push(`"${studentNameRaw}" is not enrolled in this class`)
    }

    // Subject must be valid
    if (!subjectRaw) {
      errors.push("Subject is required")
    } else if (!subjectMap.has(subjectRaw.toLowerCase())) {
      errors.push(`"${subjectRaw}" is not a recognised subject. Available: ${validSubjects.join(", ")}`)
    }

    // Test must be a number within 0–TEST_MAX
    const test = parseFloat(testRaw)
    if (testRaw === "" || isNaN(test)) {
      errors.push("Test must be a number")
    } else if (test < 0 || test > TEST_MAX) {
      errors.push(`Test must be between 0 and ${TEST_MAX}`)
    }

    // Exam must be a number within 0–EXAM_MAX
    const exam = parseFloat(examRaw)
    if (examRaw === "" || isNaN(exam)) {
      errors.push("Exam must be a number")
    } else if (exam < 0 || exam > EXAM_MAX) {
      errors.push(`Exam must be between 0 and ${EXAM_MAX}`)
    }

    // Term must be valid (case-insensitive), and open for submissions
    const termNormalised = VALID_TERMS.find((t) => t.toLowerCase() === term.toLowerCase()) ?? term
    if (!term) {
      errors.push("Term is required")
    } else if (!VALID_TERMS.find((t) => t.toLowerCase() === term.toLowerCase())) {
      errors.push(`Term must be one of: ${VALID_TERMS.join(", ")}`)
    } else if (!openTerms.includes(termNormalised)) {
      errors.push(`${termNormalised} is not open yet — current term is ${openTerms[openTerms.length - 1]}`)
    }

    // Year must be a 4-digit year
    if (!year || !/^\d{4}$/.test(year)) {
      errors.push("Year must be a 4-digit number (e.g. 2025)")
    }

    // Duplicate check: same student + subject + term + year
    const key = `${studentName}|${subject}|${termNormalised}|${year}`
    if (seen.has(key)) {
      errors.push(`Duplicate entry for ${studentName} - ${subject} (${termNormalised} ${year})`)
    } else {
      seen.add(key)
    }

    rows.push({
      studentName,
      subject,
      test: isNaN(test) ? 0 : test,
      exam: isNaN(exam) ? 0 : exam,
      term: termNormalised,
      year,
      valid: errors.length === 0,
      errors,
    })
  }

  return { rows, globalErrors }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function TeacherDashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [activeSection, setActiveSection] = useState("overview")
  const [search, setSearch] = useState("")
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)
  const [showStudentModal, setShowStudentModal] = useState(false)

  // "My Profile" — self-service avatar for the logged-in teacher
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [myProfilePicture, setMyProfilePicture] = useState("")

  useEffect(() => {
    if (status === "loading") return
    fetchJson("/users/me")
      .then((u) => setMyProfilePicture(u?.profilePicture || ""))
      .catch(() => {})
  }, [status])


  // Marks tab filters — subject, student and score range (in addition to free-text search)
  const [marksSubjectFilter, setMarksSubjectFilter] = useState("")
  const [marksStudentFilter, setMarksStudentFilter] = useState("")
  const [marksMinScore, setMarksMinScore] = useState("")
  const [marksMaxScore, setMarksMaxScore] = useState("")
  const [marksTermFilter, setMarksTermFilter] = useState("")
  const [marksStatusFilter, setMarksStatusFilter] = useState("")
  const [studentProgress, setStudentProgress] = useState("")
  const [discSearch, setDiscSearch] = useState("")
  const [discType, setDiscType] = useState("")

  // Upload state
  const [uploadStep, setUploadStep] = useState<"idle" | "preview" | "success">("idle")
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([])
  const [globalErrors, setGlobalErrors] = useState<string[]>([])
  const [fileName, setFileName] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [savedCount, setSavedCount] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Template builder selections — the downloaded template is pre-filled with
  // every enrolled student's name plus these fixed values, so the teacher only
  // ever has to type in Test/Exam numbers (never free-type a name or subject).
  const [templateSubjectId, setTemplateSubjectId] = useState("")
  const [templateTerm, setTemplateTerm] = useState("Term 1")
  const [templateYear, setTemplateYear] = useState(String(new Date().getFullYear()))

  // Data loaded from the API
  const [students, setStudents] = useState<Student[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [marks, setMarks] = useState<Mark[]>([])
  const [discRecords, setDiscRecords] = useState<DisciplineItem[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Current term — set by the school admin; only terms up to it are open for new uploads
  const [currentTerm, setCurrentTerm] = useState("Term 1")
  const openTerms = availableTerms(currentTerm)

  // Notifications (real, persisted via /api/notifications)
  interface NotificationItem { id: string; title: string; body: string; read: boolean; createdAt: string }
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadNotifCount, setUnreadNotifCount] = useState(0)

  const loadNotifications = useCallback(() => {
    apiFetch("/notifications")
      .then((r) => (r.ok ? r.json() : { notifications: [], unreadCount: 0 }))
      .then((data) => {
        setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
        setUnreadNotifCount(data.unreadCount ?? 0)
      })
      .catch(() => {})
  }, [])

  const markAllNotificationsRead = async () => {
    try {
      await apiFetch("/notifications/mark-all-read", { method: "PATCH" })
      loadNotifications()
    } catch {
      // non-critical
    }
  }

  // Messages with the school admin (real, persisted via /api/conversations)
  const [conversation, setConversation] = useState<ConversationWithMessages | null>(null)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messageSending, setMessageSending] = useState(false)

  const loadConversation = useCallback(() => {
    setMessagesLoading(true)
    apiFetch("/conversations")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setConversation(data))
      .catch(() => { })
      .finally(() => setMessagesLoading(false))
  }, [])

  async function sendMessageToAdmin(text: string) {
    setMessageSending(true)
    try {
      const url = conversation ? `/conversations/${conversation.id}/messages` : "/conversations"
      const res = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      })
      if (!res.ok) return
      await loadConversation()
    } finally {
      setMessageSending(false)
    }
  }

  const lastMessage = conversation?.messages[conversation.messages.length - 1]
  const messagesUnread = Boolean(
    lastMessage &&
    lastMessage.senderUserId !== session?.user.id &&
    (!conversation?.otherLastReadAt || new Date(conversation.otherLastReadAt) < new Date(lastMessage.createdAt))
  )

  // Discipline entry form
  const [discForm, setDiscForm] = useState({ studentId: "", type: "Merit", category: "", points: "3", note: "", date: "", actionTaken: "" })
  const [discSubmitting, setDiscSubmitting] = useState(false)
  const [discError, setDiscError] = useState<string | null>(null)
  const [discSaved, setDiscSaved] = useState(false)

  useEffect(() => {
    if (status === "loading") return
    if (!session) { router.push("/auth/signin"); return }
    if (session.user.role !== "TEACHER") { router.push("/"); return }
  }, [session, status, router])

  const loadData = useCallback(async () => {
    setDataLoading(true)
    setLoadError(null)
    try {
      const [st, su, mk, dr] = await Promise.all([
        fetchJson("/students"),
        fetchJson("/subjects"),
        fetchJson("/marks"),
        fetchJson("/discipline"),
      ])
      setStudents((st as RawStudent[]).map(normalizeStudent))
      setSubjects((su as RawSubject[]).map(normalizeSubject))
      setMarks((mk as RawMark[]).map(normalizeMark))
      setDiscRecords((dr as RawDisciplineRec[]).map(normalizeDiscipline))
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load data")
    } finally {
      setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    if (status === "authenticated" && session?.user.role === "TEACHER") loadData()
  }, [status, session?.user.role, loadData])

  useEffect(() => {
    if (status === "authenticated" && session?.user.role === "TEACHER") loadNotifications()
  }, [status, session?.user.role, loadNotifications])

  useEffect(() => {
    if (status === "authenticated" && session?.user.role === "TEACHER") loadConversation()
  }, [status, session?.user.role, loadConversation])

  useEffect(() => {
    if (status !== "authenticated" || session?.user.role !== "TEACHER") return
    fetchJson("/schools/me")
      .then((s) => {
        const term = s?.currentTerm || "Term 1"
        setCurrentTerm(term)
        setTemplateTerm(term)
      })
      .catch(() => {})
  }, [status, session?.user.role])

  useEffect(() => {
    if (activeSection !== "messages" || !conversation || !messagesUnread) return
    apiFetch(`/conversations/${conversation.id}/read`, { method: "PATCH" })
      .then(() => setConversation((prev) => (prev ? { ...prev, otherLastReadAt: new Date().toISOString() } : prev)))
      .catch(() => { })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, conversation?.id, messagesUnread])

  // Default the template subject to the first one available once subjects load
  useEffect(() => {
    if (!templateSubjectId && subjects.length > 0) setTemplateSubjectId(subjects[0].id)
  }, [subjects, templateSubjectId])

  const menuItems = [
    { id: "overview", label: "Overview", icon: Squares2X2Icon },
    { id: "students", label: "My Students", icon: UserGroupIcon },
    { id: "marks", label: "Marks", icon: BookOpenIcon },
    { id: "upload", label: "Upload Marks", icon: ArrowUpTrayIcon },
    { id: "discipline", label: "Discipline", icon: ShieldExclamationIcon },
    { id: "messages", label: "Messages", icon: ChatBubbleLeftRightIcon, badge: messagesUnread ? 1 : 0 },
    { id: "notifications", label: "Notifications", icon: BellIcon, badge: unreadNotifCount },
  ] as const

  const submitDiscipline = async (e: React.FormEvent) => {
    e.preventDefault()
    const points = parseFloat(discForm.points)
    if (!discForm.studentId) { setDiscError("Please select a student"); return }
    if (!discForm.category.trim()) { setDiscError("Category is required"); return }
    if (isNaN(points) || points <= 0) { setDiscError("Points must be a positive number"); return }
    setDiscSubmitting(true)
    setDiscError(null)
    setDiscSaved(false)
    try {
      const res = await apiFetch("/discipline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: discForm.studentId,
          type: discForm.type,
          category: discForm.category.trim(),
          points,
          note: discForm.note.trim() || undefined,
          date: discForm.date || undefined,
          actionTaken: discForm.actionTaken.trim() || undefined,
        }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to save record")
      }
      const created = await res.json()
      setDiscRecords((prev) => [normalizeDiscipline(created), ...prev])
      setDiscForm({ studentId: "", type: "Merit", category: "", points: "3", note: "", date: "", actionTaken: "" })
      setDiscSaved(true)
    } catch (err) {
      setDiscError(err instanceof Error ? err.message : "Failed to save record")
    } finally {
      setDiscSubmitting(false)
    }
  }

  // A teacher's account is scoped to a school, not a single class, so derive a
  // sensible label from the students actually returned.
  const classNames = [...new Set(students.map((s) => s.className).filter((c): c is string => Boolean(c)))]
  const classLabel = classNames.length === 1 ? classNames[0] : classNames.length > 1 ? "All Classes" : "My Class"

  // The downloaded template is pre-filled with every enrolled student's name
  // (already spelled exactly right) plus the chosen subject/term/year, so the
  // teacher only ever has to fill in the Test and Exam columns.
  const templateSubjectName = subjects.find((s) => s.id === templateSubjectId)?.name ?? ""
  const csvEscape = (value: string) => (/[,"\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  const templateRows = students.map((s) =>
    [csvEscape(`${s.firstName} ${s.lastName}`), csvEscape(templateSubjectName), "", "", templateTerm, templateYear].join(",")
  )
  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(
    ["Student Name,Subject,Test,Exam,Term,Year", ...templateRows].join("\n"),
  )}`
  const templateReady = templateSubjectName !== "" && students.length > 0

  const filteredStudents = students.filter((s) => {
    const q = search.toLowerCase()
    const matches = `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
    const count = new Set(marks.filter((m) => m.studentId === s.id).map((m) => m.subject)).size
    const progress = count === 0 ? "none" : count >= subjects.length ? "complete" : "missing"
    return matches && (!studentProgress || studentProgress === progress)
  })
  const studentsPage = usePaged(filteredStudents)

  const filteredMarks = marks.filter((m) => {
    const q = search.toLowerCase()
    const matchesSearch = !q || m.studentName.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q)
    const matchesSubject = !marksSubjectFilter || m.subject === marksSubjectFilter
    const matchesStudent = !marksStudentFilter || m.studentId === marksStudentFilter
    const min = marksMinScore === "" ? null : Number(marksMinScore)
    const max = marksMaxScore === "" ? null : Number(marksMaxScore)
    const matchesMin = min === null || isNaN(min) || m.score >= min
    const matchesMax = max === null || isNaN(max) || m.score <= max
    const matchesTerm = !marksTermFilter || m.term === marksTermFilter
    const matchesStatus = !marksStatusFilter || m.status === marksStatusFilter
    return matchesSearch && matchesSubject && matchesStudent && matchesMin && matchesMax && matchesTerm && matchesStatus
  })
  const marksPage = usePaged(filteredMarks)
  const dq = discSearch.trim().toLowerCase()
  const filteredDisc = discRecords.filter((d) =>
    (!dq || `${d.studentName} ${d.category} ${d.note} ${d.actionTaken}`.toLowerCase().includes(dq)) && (!discType || d.type === discType))
  const discPage = usePaged(filteredDisc)

  const resetMarksFilters = () => {
    setSearch("")
    setMarksSubjectFilter("")
    setMarksStudentFilter("")
    setMarksMinScore("")
    setMarksMaxScore("")
    setMarksTermFilter("")
    setMarksStatusFilter("")
  }

  // Grade helper
  const grade = (score: number, max: number) => {
    const pct = (score / max) * 100
    if (pct >= 90) return { label: "A+", color: "text-green-700 bg-green-100" }
    if (pct >= 80) return { label: "A", color: "text-green-600 bg-green-50" }
    if (pct >= 70) return { label: "B", color: "text-indigo-600 bg-indigo-100" }
    if (pct >= 60) return { label: "C", color: "text-yellow-600 bg-yellow-100" }
    if (pct >= 50) return { label: "D", color: "text-orange-600 bg-orange-100" }
    return { label: "F", color: "text-red-600 bg-red-100" }
  }

  // File handler — reads CSV/Excel-exported-as-CSV
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Accept .csv or .xlsx (we parse as text; xlsx support note shown to user)
    if (!file.name.endsWith(".csv") && !file.name.endsWith(".xlsx")) {
      setGlobalErrors(["Only .csv or .xlsx files are accepted."])
      setUploadStep("preview")
      setParsedRows([])
      return
    }

    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      const validStudentNames = students.map((s) => `${s.firstName} ${s.lastName}`)
      const validSubjectNames = subjects.map((s) => s.name)
      const { rows, globalErrors: gErr } = validateAndParseCSV(text, validStudentNames, validSubjectNames, openTerms)
      setGlobalErrors(gErr)
      setParsedRows(rows)
      setUploadStep("preview")
    }
    reader.readAsText(file)
  }

  const validRows = parsedRows.filter((r) => r.valid)
  const invalidRows = parsedRows.filter((r) => !r.valid)

  const handleSubmit = async () => {
    if (validRows.length === 0) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const studentIdByName = new Map(students.map((s) => [`${s.firstName} ${s.lastName}`, s.id]))
      const subjectIdByName = new Map(subjects.map((s) => [s.name, s.id]))
      const records = validRows.map((r) => ({
        studentId: studentIdByName.get(r.studentName)!,
        subjectId: subjectIdByName.get(r.subject)!,
        test: r.test,
        exam: r.exam,
        term: r.term,
        year: r.year,
      }))
      const res = await apiFetch("/marks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to save marks")
      }
      const result = await res.json()
      setSavedCount(typeof result.saved === "number" ? result.saved : validRows.length)
      // Refresh the marks table with what's now persisted
      const mk = await fetchJson("/marks")
      setMarks((mk as RawMark[]).map(normalizeMark))
      setUploadStep("success")
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Failed to save marks")
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetUpload = () => {
    setUploadStep("idle")
    setParsedRows([])
    setGlobalErrors([])
    setFileName("")
    setSubmitError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  if (status !== "authenticated") return <FullPageSpinner />

  const navigate = (id: string) => {
    setActiveSection(id as typeof activeSection)
    setSearch(""); setMarksSubjectFilter(""); setMarksStudentFilter(""); setMarksMinScore(""); setMarksMaxScore("")
  }
  const sectionTitle = activeSection === "overview" ? "Dashboard" : menuItems.find((m) => m.id === activeSection)?.label ?? ""
  const pendingMarks = marks.filter((m) => m.status === "PENDING").length
  const termMarks = marks.filter((m) => m.term === currentTerm)
  const subjectAverages = subjects
    .map((sub) => {
      const ms = marks.filter((m) => m.subject === sub.name)
      return { label: sub.name, value: ms.length ? Math.round((ms.reduce((a, m) => a + m.score / m.maxScore, 0) / ms.length) * 1000) / 10 : 0, count: ms.length }
    })
  const bestSubject = [...subjectAverages].filter((x) => x.count > 0).sort((a, b) => b.value - a.value)[0]
  const missingThisTerm = Math.max(0, students.length * subjects.length - termMarks.length)

  // Header search: quick actions, then students (open their report) and subjects (filter marks).
  const quickActions: QuickAction[] = [
    { id: "upload", label: "Upload marks", group: "Quick actions", icon: ArrowUpTrayIcon, suggested: true, keywords: "import csv excel results", run: () => navigate("upload") },
    { id: "template", label: "Download the marks template", group: "Quick actions", icon: DocumentArrowDownIcon, keywords: "csv excel spreadsheet", run: () => navigate("upload") },
    { id: "merit", label: "Record a merit or demerit", group: "Quick actions", icon: ShieldExclamationIcon, suggested: true, keywords: "discipline behaviour conduct", run: () => navigate("discipline") },
    { id: "pending", label: "Marks waiting for approval", group: "Quick actions", icon: ClockIcon, hint: pendingMarks ? `${pendingMarks} pending` : undefined, keywords: "pending status",
      run: () => { navigate("marks"); setMarksStatusFilter("PENDING") } },
    { id: "message", label: "Message the school", group: "Quick actions", icon: ChatBubbleLeftRightIcon, keywords: "admin chat", run: () => navigate("messages") },
    ...students.map((st) => ({ id: `student-${st.id}`, label: `${st.firstName} ${st.lastName}`, group: "Students", icon: UserGroupIcon, hint: "Open report", keywords: st.email,
      run: () => { navigate("students"); setSelectedStudent(st); setShowStudentModal(true) } })),
    ...subjects.map((sub) => ({ id: `subject-${sub.id}`, label: sub.name, group: "Subjects", icon: BookOpenIcon, hint: `${sub.code} · see marks`, keywords: sub.code,
      run: () => { navigate("marks"); setMarksSubjectFilter(sub.name) } })),
  ]

  return (
    <DashboardShell
      role="Teacher"
      nav={menuItems}
      active={activeSection}
      onNavigate={navigate}
      title={sectionTitle}
      subtitle={`${classLabel} · ${currentTerm}`}
      user={{ name: session?.user?.name ?? "Teacher", picture: myProfilePicture }}
      onProfileClick={() => setShowProfileModal(true)}
      messages={{ unread: messagesUnread, onClick: () => navigate("messages") }}
      notifications={{ count: unreadNotifCount, onClick: () => navigate("notifications") }}
      actions={quickActions}
      sidebarExtra={
        <div className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-100/80">My class</p>
          <p className="truncate text-sm font-bold text-white">{classLabel}</p>
          <p className="text-xs text-indigo-100/80">{students.length} students · {subjects.length} subjects</p>
        </div>
      }
    >
            {dataLoading ? (
              <Spinner />
            ) : loadError ? (
              <LoadError message={loadError} onRetry={loadData} />
            ) : (
              <>

            {/* ── Overview ── */}
            {activeSection === "overview" && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="min-w-0 space-y-6">
                  <WelcomeCard
                    name={session?.user?.name ?? "Teacher"}
                    action={<WelcomeAction onClick={() => navigate("upload")}>Upload marks</WelcomeAction>}
                  >
                    {missingThisTerm > 0
                      ? <><strong className="text-indigo-700">{missingThisTerm} {missingThisTerm === 1 ? "mark" : "marks"}</strong> still to enter for {currentTerm}.{pendingMarks > 0 && <> {pendingMarks} already sent and waiting for school approval.</>}</>
                      : <>Every mark for {currentTerm} is in.{pendingMarks > 0 ? <> {pendingMarks} still waiting for school approval.</> : " Great work!"}</>}
                  </WelcomeCard>

                  <StatGrid>
                    <StatCard label="My students" value={students.length} icon={UserGroupIcon} tone="indigo" />
                    <StatCard label="Subjects" value={subjects.length} icon={BookOpenIcon} tone="sky" />
                    <StatCard label="Marks recorded" value={marks.length} icon={ChartBarIcon} tone="emerald" />
                    <StatCard label="Awaiting approval" value={pendingMarks} icon={ClockIcon} tone="amber" />
                  </StatGrid>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <Panel title="Performance">
                      {bestSubject && (
                        <div className="mb-5 flex items-end gap-3">
                          <p className="text-4xl font-extrabold tracking-tight text-slate-900">{bestSubject.value}</p>
                          <p className="pb-1 text-xs leading-tight text-slate-500">best average<br /><span className="font-bold text-slate-700">{bestSubject.label}</span></p>
                        </div>
                      )}
                      <BarChart data={subjectAverages} max={100} format={(v) => `${v}%`} empty="No marks recorded yet." />
                    </Panel>
                    <Panel title={`Marks entered · ${currentTerm}`}>
                      {subjects.length === 0 ? (
                        <p className="py-6 text-center text-sm text-slate-400">No subjects assigned yet.</p>
                      ) : (
                        <div className="grid grid-cols-2 gap-y-6">
                          {subjects.slice(0, 6).map((sub) => (
                            <Ring key={sub.id}
                              value={students.length ? (new Set(termMarks.filter((m) => m.subject === sub.name).map((m) => m.studentId)).size / students.length) * 100 : 0}
                              label={sub.name} />
                          ))}
                        </div>
                      )}
                    </Panel>
                  </div>
                </div>

                <div className="space-y-6">
                  <Panel title="Recent marks" action={<PanelLink onClick={() => navigate("marks")}>See all</PanelLink>}>
                    {marks.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-400">No marks yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {marks.slice(0, 5).map((m, i) => {
                          const g = grade(m.score, m.maxScore)
                          return (
                            <ListRow key={i}
                              leading={<Avatar name={m.studentName} className="h-10 w-10 text-xs" />}
                              title={m.studentName}
                              sub={`${m.subject} · ${m.term}`}
                              trailing={<span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${g.color}`}>{m.score}</span>} />
                          )
                        })}
                      </div>
                    )}
                  </Panel>

                  <Panel title="Notifications" action={<PanelLink onClick={() => navigate("notifications")}>See all</PanelLink>}>
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-400">Nothing new.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {notifications.slice(0, 3).map((n) => (
                          <ListRow key={n.id}
                            leading={<IconDot icon={BellIcon} tone={n.read ? "sky" : "rose"} />}
                            title={n.title}
                            sub={n.body} />
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>
              </div>
            )}

            {/* ── Students ── */}
            {activeSection === "students" && (
              <div className="space-y-6">
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title={`My students · ${classLabel}`}
                    count={students.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search students…"
                    filters={<FilterSelect label="Marks" value={studentProgress} onChange={setStudentProgress}
                      options={[{ value: "complete", label: "All subjects entered" }, { value: "missing", label: "Some missing" }, { value: "none", label: "No marks yet" }]} />}
                    onClear={search || studentProgress ? () => { setSearch(""); setStudentProgress("") } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Marks Recorded</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Avg Score</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredStudents.length === 0 && <EmptyRow colSpan={4}>No students match these filters.</EmptyRow>}
                        {studentsPage.items.map((s) => {
                          const studentMarks = marks.filter((m) => m.studentId === s.id)
                          const avg = studentMarks.length
                            ? Math.round(studentMarks.reduce((a, m) => a + (m.score / m.maxScore) * 100, 0) / studentMarks.length)
                            : null
                          const g = avg !== null ? grade(avg, 100) : null
                          return (
                            <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center">
                                  <div className="h-10 w-10 rounded-full bg-indigo-100 bg-cover bg-center flex items-center justify-center overflow-hidden"
                                    style={s.profilePicture ? { backgroundImage: `url(${s.profilePicture})` } : undefined}>
                                    {!s.profilePicture && <span className="text-sm font-medium text-indigo-600">{s.firstName.charAt(0)}</span>}
                                  </div>
                                  <div className="ml-3">
                                    <p className="text-sm font-medium text-gray-900">{s.firstName} {s.lastName}</p>
                                    <p className="text-xs text-gray-500">{s.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-700">{studentMarks.length} / {subjects.length}</td>
                              <td className="px-6 py-4">
                                {avg !== null && g ? (
                                  <div className="flex items-center space-x-2">
                                    <span className="text-sm text-gray-700">{avg}%</span>
                                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${g.color}`}>{g.label}</span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-400">No marks yet</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <RowActions><RowAction kind="report" onClick={() => { setSelectedStudent(s); setShowStudentModal(true) }} /></RowActions>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={studentsPage} noun="students" />
                </div>
              </div>
            )}

            {/* ── Marks ── */}
            {activeSection === "marks" && (
              <div className="space-y-6">
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title={`Marks · ${classLabel}`}
                    count={marks.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search by student or subject…"
                    right={<button type="button" onClick={() => setActiveSection("upload")} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/30 hover:bg-indigo-700"><ArrowUpTrayIcon className="h-4 w-4" /> Upload marks</button>}
                    filters={<>
                      <FilterSelect label="Subject" value={marksSubjectFilter} onChange={setMarksSubjectFilter} options={subjects.map((x) => ({ value: x.name, label: x.name }))} />
                      <FilterSelect label="Student" value={marksStudentFilter} onChange={setMarksStudentFilter} options={students.map((x) => ({ value: x.id, label: `${x.firstName} ${x.lastName}` }))} />
                      <FilterSelect label="Term" value={marksTermFilter} onChange={setMarksTermFilter} options={[...new Set(marks.map((m) => m.term))].sort().map((t) => ({ value: t, label: t }))} />
                      <FilterSelect label="Status" value={marksStatusFilter} onChange={setMarksStatusFilter} options={[{ value: "APPROVED", label: "Approved" }, { value: "PENDING", label: "Pending" }]} />
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pl-3.5 pr-1.5 text-xs font-semibold text-slate-500 ring-1 ring-slate-200">
                        Score
                        <input type="number" min={0} max={100} placeholder="0" aria-label="Minimum score" value={marksMinScore} onChange={(e) => setMarksMinScore(e.target.value)} className="min-h-0! w-14 rounded-full! px-2 py-1 text-xs" />
                        –
                        <input type="number" min={0} max={100} placeholder="100" aria-label="Maximum score" value={marksMaxScore} onChange={(e) => setMarksMaxScore(e.target.value)} className="min-h-0! w-14 rounded-full! px-2 py-1 text-xs" />
                      </span>
                    </>}
                    onClear={search || marksSubjectFilter || marksStudentFilter || marksTermFilter || marksStatusFilter || marksMinScore || marksMaxScore ? resetMarksFilters : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Score</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Grade</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Term</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Year</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredMarks.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-6 py-10 text-center text-sm text-gray-500">
                              No marks match the current filters.
                            </td>
                          </tr>
                        ) : (
                          marksPage.items.map((m, i) => {
                            const g = grade(m.score, m.maxScore)
                            return (
                              <tr key={i} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="flex items-center">
                                    <Avatar name={m.studentName} className="h-8 w-8 text-[10px]" />
                                    <p className="ml-3 text-sm font-medium text-gray-900">{m.studentName}</p>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-700">{m.subject}</td>
                                <td className="px-6 py-4 text-sm text-gray-700">{m.score} / {m.maxScore}</td>
                                <td className="px-6 py-4">
                                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${g.color}`}>{g.label}</span>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-500">{m.term}</td>
                                <td className="px-6 py-4 text-sm text-gray-500">{m.year}</td>
                                <td className="px-6 py-4">
                                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                    m.status === "APPROVED" ? "text-green-700 bg-green-100" : "text-orange-700 bg-orange-100"
                                  }`}>
                                    {m.status === "APPROVED" ? "Approved" : "Pending"}
                                  </span>
                                </td>
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={marksPage} noun="marks" />
                </div>
              </div>
            )}

            {/* ── Upload Marks ── */}
            {activeSection === "upload" && (
              <div className="space-y-6">
                <h3 className="text-xl font-extrabold tracking-tight text-slate-900">Upload Marks</h3>

                {/* Template download + instructions */}
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-6 space-y-4">
                  <div>
                    <h4 className="text-sm font-semibold text-indigo-900 mb-1">Before you upload</h4>
                    <ul className="text-sm text-indigo-800 space-y-1 list-disc list-inside">
                      <li>The template is pre-filled with every student in your class and the subject/term/year picked below — just fill in <span className="font-medium">Test</span> and <span className="font-medium">Exam</span> for each row</li>
                      <li>File must be <span className="font-medium">.csv</span> format (export from Excel as CSV)</li>
                      <li>Required columns: <span className="font-mono text-xs bg-indigo-100 px-1 rounded">Student Name, Subject, Test, Exam, Term, Year</span></li>
                      <li>Don&apos;t rename students or subjects in the file — they must match exactly what&apos;s registered (case-insensitive)</li>
                      <li><span className="font-medium">Test</span> is out of {TEST_MAX} and <span className="font-medium">Exam</span> is out of {EXAM_MAX} (total {TEST_MAX + EXAM_MAX})</li>
                      <li>No duplicate entries (same student + subject + term + year)</li>
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-end gap-3 pt-3 border-t border-indigo-200">
                    <div>
                      <label className="block text-xs font-medium text-indigo-900 mb-1">Subject</label>
                      <select
                        value={templateSubjectId}
                        onChange={(e) => setTemplateSubjectId(e.target.value)}
                        className="rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {subjects.length === 0 && <option value="">No subjects assigned</option>}
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-indigo-900 mb-1">Term</label>
                      <select
                        value={templateTerm}
                        onChange={(e) => setTemplateTerm(e.target.value)}
                        className="rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {openTerms.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-indigo-900 mb-1">Year</label>
                      <input
                        type="number"
                        value={templateYear}
                        onChange={(e) => setTemplateYear(e.target.value)}
                        className="w-24 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <a
                      href={templateReady ? templateHref : undefined}
                      download={templateReady ? "marks_template.csv" : undefined}
                      aria-disabled={!templateReady}
                      className={`inline-flex items-center px-4 py-2 text-white text-sm rounded-lg transition-colors ${
                        templateReady ? "bg-indigo-600 hover:bg-indigo-700" : "bg-gray-300 cursor-not-allowed pointer-events-none"
                      }`}
                    >
                      <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
                      Download Template ({students.length} student{students.length === 1 ? "" : "s"})
                    </a>
                  </div>
                </div>

                {/* Step: idle */}
                {uploadStep === "idle" && (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-white border-2 border-dashed border-gray-300 rounded-xl p-12 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors"
                  >
                    <ArrowUpTrayIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-lg font-medium text-gray-700">Click to upload your marks file</p>
                    <p className="text-sm text-gray-500 mt-1">Supports .csv files (Excel export)</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.xlsx"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </div>
                )}

                {/* Step: preview */}
                {uploadStep === "preview" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] px-6 py-4">
                      <div className="flex items-center space-x-3">
                        <ArrowUpTrayIcon className="h-5 w-5 text-indigo-600" />
                        <span className="text-sm font-medium text-gray-900">{fileName}</span>
                        <span className="text-xs text-gray-500">{parsedRows.length} rows</span>
                      </div>
                      <button onClick={resetUpload} className="text-sm text-gray-500 hover:text-red-600 transition-colors">
                        Change file
                      </button>
                    </div>

                    {/* Global errors */}
                    {globalErrors.length > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <div className="flex items-center mb-2">
                          <ExclamationTriangleIcon className="h-5 w-5 text-red-600 mr-2" />
                          <p className="text-sm font-semibold text-red-800">File cannot be processed</p>
                        </div>
                        <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
                          {globalErrors.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      </div>
                    )}

                    {/* Summary */}
                    {globalErrors.length === 0 && (
                      <div className="grid grid-cols-3 gap-4">
                        <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-4 text-center">
                          <p className="text-xl font-extrabold tracking-tight text-slate-900">{parsedRows.length}</p>
                          <p className="text-sm text-gray-500">Total Rows</p>
                        </div>
                        <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-4 text-center">
                          <p className="text-2xl font-bold text-green-600">{validRows.length}</p>
                          <p className="text-sm text-gray-500">Valid</p>
                        </div>
                        <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-4 text-center">
                          <p className="text-2xl font-bold text-red-600">{invalidRows.length}</p>
                          <p className="text-sm text-gray-500">Errors</p>
                        </div>
                      </div>
                    )}

                    {/* Rows preview table */}
                    {parsedRows.length > 0 && globalErrors.length === 0 && (
                      <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
                          <p className="text-sm font-medium text-gray-700">Preview — all rows must be valid before submitting</p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="dash-table min-w-full">
                            <thead>
                              <tr className="border-b border-gray-200 bg-gray-50">
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Row</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Student</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Subject</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Test</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Exam</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Total</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Term</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Year</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {parsedRows.map((row, i) => (
                                <tr key={i} className={row.valid ? "hover:bg-gray-50" : "bg-red-50"}>
                                  <td className="px-4 py-3 text-xs text-gray-500">{i + 2}</td>
                                  <td className="px-4 py-3 text-sm text-gray-900">{row.studentName || "—"}</td>
                                  <td className="px-4 py-3 text-sm text-gray-700">{row.subject || "—"}</td>
                                  <td className="px-4 py-3 text-sm text-gray-700">{row.test}/{TEST_MAX}</td>
                                  <td className="px-4 py-3 text-sm text-gray-700">{row.exam}/{EXAM_MAX}</td>
                                  <td className="px-4 py-3 text-sm font-medium text-gray-900">{row.test + row.exam}/{TEST_MAX + EXAM_MAX}</td>
                                  <td className="px-4 py-3 text-sm text-gray-500">{row.term || "—"}</td>
                                  <td className="px-4 py-3 text-sm text-gray-500">{row.year || "—"}</td>
                                  <td className="px-4 py-3">
                                    {row.valid ? (
                                      <span className="inline-flex items-center text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                                        <CheckCircleIcon className="h-3 w-3 mr-1" /> Valid
                                      </span>
                                    ) : (
                                      <div>
                                        <span className="inline-flex items-center text-xs text-red-700 bg-red-100 px-2 py-0.5 rounded-full mb-1">
                                          <ExclamationTriangleIcon className="h-3 w-3 mr-1" /> Error
                                        </span>
                                        <ul className="text-xs text-red-600 list-disc list-inside">
                                          {row.errors.map((e, j) => <li key={j}>{e}</li>)}
                                        </ul>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Submit error */}
                    {submitError && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center">
                        <ExclamationTriangleIcon className="h-5 w-5 text-red-600 mr-2 flex-shrink-0" />
                        <p className="text-sm text-red-700">{submitError}</p>
                      </div>
                    )}

                    {/* Actions */}
                    {globalErrors.length === 0 && parsedRows.length > 0 && (
                      <div className="flex items-center justify-between rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] px-6 py-4">
                        <div className="text-sm text-gray-600">
                          {invalidRows.length > 0
                            ? <span className="text-red-600 font-medium">Fix {invalidRows.length} error(s) in your file before submitting.</span>
                            : <span className="text-green-600 font-medium">All {validRows.length} rows are valid and ready to submit.</span>
                          }
                        </div>
                        <div className="flex space-x-3">
                          <button onClick={resetUpload} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm">
                            Cancel
                          </button>
                          <button
                            onClick={handleSubmit}
                            disabled={invalidRows.length > 0 || isSubmitting}
                            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isSubmitting ? "Saving..." : `Submit ${validRows.length} Marks`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Step: success */}
                {uploadStep === "success" && (
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-12 text-center">
                    <CheckCircleIcon className="h-16 w-16 text-green-500 mx-auto mb-4" />
                    <h4 className="text-xl font-semibold text-gray-900 mb-2">Marks Submitted Successfully</h4>
                    <p className="text-gray-500 mb-6">{savedCount} mark records have been saved to the database. Parents can now view their child&apos;s report.</p>
                    <button
                      onClick={() => { resetUpload(); setActiveSection("marks") }}
                      className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      View Marks
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── Discipline ── */}
            {activeSection === "discipline" && (
              <div className="space-y-6">
                
                {/* Record form */}
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6">
                  <h4 className="text-base font-semibold text-gray-900 mb-1">Record a merit or demerit</h4>
                  <p className="text-sm text-gray-500 mb-4">Logged records appear on the student&apos;s report card for their parent.</p>
                  <form onSubmit={submitDiscipline} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Student</label>
                        <select
                          value={discForm.studentId}
                          onChange={(e) => { setDiscForm((f) => ({ ...f, studentId: e.target.value })); setDiscSaved(false) }}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="">Select a student…</option>
                          {students.map((s) => (
                            <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                        <select
                          value={discForm.type}
                          onChange={(e) => setDiscForm((f) => ({ ...f, type: e.target.value }))}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="Merit">Merit</option>
                          <option value="Demerit">Demerit</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                        <input
                          type="text"
                          value={discForm.category}
                          onChange={(e) => setDiscForm((f) => ({ ...f, category: e.target.value }))}
                          placeholder="e.g. Academic Excellence, Late Arrival"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Points</label>
                          <input
                            type="number"
                            min="1"
                            value={discForm.points}
                            onChange={(e) => setDiscForm((f) => ({ ...f, points: e.target.value }))}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                          <input
                            type="date"
                            value={discForm.date}
                            onChange={(e) => setDiscForm((f) => ({ ...f, date: e.target.value }))}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Note <span className="text-gray-400">(optional)</span></label>
                      <textarea
                        value={discForm.note}
                        onChange={(e) => setDiscForm((f) => ({ ...f, note: e.target.value }))}
                        rows={2}
                        placeholder="Brief context for this record…"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Action Taken <span className="text-gray-400">(optional)</span></label>
                      <input
                        type="text"
                        value={discForm.actionTaken}
                        onChange={(e) => setDiscForm((f) => ({ ...f, actionTaken: e.target.value }))}
                        placeholder="e.g. Verbal warning, Certificate awarded, Parent notified"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-sm">
                        {discSaved && <span className="text-green-600">Record saved ✓</span>}
                        {discError && <span className="text-red-600">{discError}</span>}
                      </div>
                      <button
                        type="submit"
                        disabled={discSubmitting}
                        className="inline-flex items-center px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {discSubmitting ? "Saving…" : "Save Record"}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Records list */}
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="Records"
                    count={discRecords.length}
                    search={discSearch}
                    onSearch={setDiscSearch}
                    placeholder="Search by student, category or note…"
                    filters={<FilterSelect label="Type" value={discType} onChange={setDiscType} options={[{ value: "Merit", label: "Merit" }, { value: "Demerit", label: "Demerit" }]} />}
                    onClear={discSearch || discType ? () => { setDiscSearch(""); setDiscType("") } : undefined}
                  />
                  {filteredDisc.length === 0 ? (
                    <div className="text-center py-12">
                      <ShieldExclamationIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">{discRecords.length === 0 ? "No discipline records yet." : "No records match these filters."}</p>
                    </div>
                  ) : (
                    <>
                    <div className="overflow-x-auto">
                      <table className="dash-table min-w-full">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Type</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Category</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Points</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Note</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Action Taken</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {discPage.items.map((d) => (
                            <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                              <td className="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">{d.date}</td>
                              <td className="px-6 py-4 text-sm font-medium text-gray-900">{d.studentName}</td>
                              <td className="px-6 py-4">
                                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${d.type === "Merit" ? "text-green-700 bg-green-100" : "text-red-700 bg-red-100"}`}>{d.type}</span>
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-900">{d.category}</td>
                              <td className={`px-6 py-4 text-sm font-semibold ${d.points >= 0 ? "text-green-700" : "text-red-700"}`}>{d.points > 0 ? `+${d.points}` : d.points}</td>
                              <td className="px-6 py-4 text-sm text-gray-500">{d.note || "—"}</td>
                              <td className="px-6 py-4 text-sm text-gray-500">{d.actionTaken || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <TablePagination paged={discPage} noun="records" />
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ── Messages ── */}
            {activeSection === "messages" && (
              <div className="space-y-4">
                <p className="text-sm text-gray-500">Talk with your school admin.</p>
                {messagesLoading && !conversation ? (
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-12 text-center text-sm text-gray-400">Loading…</div>
                ) : (
                  <MessageThread
                    messages={conversation?.messages ?? []}
                    currentUserId={session!.user.id}
                    onSend={sendMessageToAdmin}
                    sending={messageSending}
                    accent="indigo"
                    placeholder="Write a message to your school admin…"
                    emptyLabel="You haven't messaged your school admin yet. Say hello!"
                  />
                )}
              </div>
            )}

            {/* ── Notifications ── */}
            {activeSection === "notifications" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-xl font-extrabold tracking-tight text-slate-900">Notifications</h3>
                  {unreadNotifCount > 0 && (
                    <button onClick={markAllNotificationsRead} className="px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-md hover:bg-indigo-100 transition-colors">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] divide-y divide-gray-100">
                  {notifications.length === 0 ? (
                    <p className="text-center text-sm text-gray-400 py-12">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`px-6 py-4 flex gap-3 ${!n.read ? "bg-indigo-50/50" : ""}`}>
                        {!n.read && <span className="mt-1.5 h-2 w-2 rounded-full bg-indigo-500 flex-shrink-0" />}
                        <div className={!n.read ? "" : "pl-5"}>
                          <p className="text-sm font-medium text-gray-900">{n.title}</p>
                          <p className="text-sm text-gray-600 mt-0.5">{n.body}</p>
                          <p className="text-xs text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

              </>
            )}


      {/* ── Student Report Modal ── */}
      {showStudentModal && selectedStudent && (
        <Drawer title="Student Report" onClose={() => setShowStudentModal(false)} size="lg">

        {/* Student header */}
        <div className="flex items-center space-x-4 pb-4 border-b mb-4">
          <div className="h-14 w-14 rounded-full bg-indigo-100 flex items-center justify-center">
            <span className="text-xl font-bold text-indigo-600">{selectedStudent.firstName.charAt(0)}</span>
          </div>
          <div>
            <h4 className="text-lg font-semibold text-gray-900">{selectedStudent.firstName} {selectedStudent.lastName}</h4>
            <p className="text-sm text-gray-500">{selectedStudent.email} · {classLabel}</p>
          </div>
        </div>

        {/* Marks table */}
        {(() => {
          const studentMarks = marks.filter((m) => m.studentId === selectedStudent.id)
          if (studentMarks.length === 0) {
            return <p className="text-sm text-gray-500 text-center py-8">No marks recorded yet.</p>
          }
          const avg = Math.round(studentMarks.reduce((a, m) => a + (m.score / m.maxScore) * 100, 0) / studentMarks.length)
          const g = grade(avg, 100)
          return (
            <>
              <table className="dash-table min-w-full mb-4">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Subject</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Score</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase">%</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Grade</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Term</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {studentMarks.map((m, i) => {
                    const pct = Math.round((m.score / m.maxScore) * 100)
                    const gr = grade(m.score, m.maxScore)
                    return (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{m.subject}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{m.score}/{m.maxScore}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{pct}%</td>
                        <td className="px-4 py-3"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${gr.color}`}>{gr.label}</span></td>
                        <td className="px-4 py-3 text-sm text-gray-500">{m.term} {m.year}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-3">
                <span className="text-sm font-medium text-gray-700">Overall Average</span>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-gray-900">{avg}%</span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${g.color}`}>{g.label}</span>
                </div>
              </div>
            </>
          )
        })()}

        <div className="drawer-actions flex justify-end">
          <button onClick={() => setShowStudentModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Close</button>
        </div>
        </Drawer>
      )}

      {/* ── My Profile Modal ── */}
      {showProfileModal && (
        <ProfileDrawer
          name={session?.user?.name ?? "Teacher"}
          role="Teacher"
          picture={myProfilePicture}
          onPictureChange={setMyProfilePicture}
          details={[{ label: "Class", value: classLabel }, { label: "Subjects", value: subjects.length }]}
          onClose={() => setShowProfileModal(false)}
        />
      )}

    </DashboardShell>
  )
}
