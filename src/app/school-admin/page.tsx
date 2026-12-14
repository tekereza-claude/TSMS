"use client"

import { apiFetch } from "@/lib/api"
import { useSession } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useEffect, useState, useCallback, type ChangeEvent } from "react"
import {
  AcademicCapIcon,
  UserGroupIcon,
  BookOpenIcon,
  RectangleGroupIcon,
  PlusIcon,
  BanknotesIcon,
  TrashIcon,
  HomeModernIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  Squares2X2Icon,
  PlusCircleIcon,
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
import { TERM_ORDER } from "@/lib/terms"
import ConversationList, { type ConversationSummary, isUnread } from "@/components/messaging/ConversationList"

// ─── UI Types (flat shapes the components render) ──────────────────────────────

interface Teacher {
  id: string
  name: string
  email: string
  classes: string[]
  joinedDate: string
}

interface Student {
  id: string
  firstName: string
  lastName: string
  email?: string
  classId: string
  className: string
  joinedDate: string
  profilePicture?: string   // base64 data URL
  admissionCode: string
}

interface Class {
  id: string
  name: string
  grade: string
  teacherId: string
  teacher: string
  students: number
}

interface Subject {
  id: string
  name: string
  code: string
  teacherId: string
  teacher: string
}

// ─── Raw API shapes (TSMS API: related records nested as objects) ──────────────

interface RawUser { id: string; name: string; email: string; createdAt?: string }
interface RawTeacher {
  id: string
  user: RawUser | null
  classes?: { id: string; name: string; grade: string }[]
}
interface RawStudent {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  classId?: string | null
  class?: { id: string; name?: string } | null
  profilePicture?: string | null
  admissionCode: string
  createdAt?: string
}
interface RawClass {
  id: string
  name: string
  grade: string
  teacherId?: string | null
  studentCount?: number
}
interface RawSubject {
  id: string
  name: string
  code: string
  teacherId?: string | null
  teacher?: { id: string; user?: { name?: string } | null } | null
}

interface FeeStudent { id: string; name: string }
interface FeeItemInput { item: string; amount: string; term: string }
interface RawFeeDoc {
  currency?: string
  dueDate?: string | null
  items?: { item: string; amount: number; term: string }[]
  paid?: number
}

// ─── Helpers & normalizers ─────────────────────────────────────────────────────

async function fetchJson(url: string) {
  const res = await apiFetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

const shortDate = (d?: string) => (d ? String(d).slice(0, 10) : "—")

function normalizeTeacher(t: RawTeacher): Teacher {
  return {
    id: t.id,
    name: t.user?.name ?? "Unknown",
    email: t.user?.email ?? "",
    classes: (t.classes ?? []).map((c) => c.name),
    joinedDate: shortDate(t.user?.createdAt),
  }
}

function normalizeStudent(s: RawStudent): Student {
  return {
    id: s.id,
    firstName: s.firstName,
    lastName: s.lastName,
    email: s.email ?? "",
    classId: s.classId ?? "",
    className: s.class?.name ?? "Unassigned",
    joinedDate: shortDate(s.createdAt),
    profilePicture: s.profilePicture ?? undefined,
    admissionCode: s.admissionCode,
  }
}

function normalizeClass(c: RawClass, teacherName: (id: string) => string): Class {
  const tid = c.teacherId ?? ""
  return {
    id: c.id,
    name: c.name,
    grade: c.grade,
    teacherId: tid,
    teacher: tid ? teacherName(tid) : "Unassigned",
    students: c.studentCount ?? 0,
  }
}

function normalizeSubject(s: RawSubject): Subject {
  return {
    id: s.id,
    name: s.name,
    code: s.code,
    teacherId: s.teacherId ?? "",
    teacher: s.teacher?.user?.name ?? "Unassigned",
  }
}

interface Parent {
  id: string
  name: string
  email: string
  phone: string
  students: { id: string; firstName: string; lastName: string }[]
  joinedDate: string
  status: "PENDING" | "APPROVED" | "REJECTED"
}

interface RawParent {
  id: string
  user: RawUser | null
  children: { id: string; firstName: string; lastName: string }[]
  phone?: string
  status?: "PENDING" | "APPROVED" | "REJECTED"
  createdAt?: string
}

function normalizeParent(p: RawParent): Parent {
  return {
    id: p.id,
    name: p.user?.name ?? "Unknown",
    email: p.user?.email ?? "",
    phone: p.phone ?? "",
    students: (p.children ?? []).map((c) => ({ id: c.id, firstName: c.firstName, lastName: c.lastName })),
    joinedDate: shortDate(p.user?.createdAt ?? p.createdAt),
    status: p.status ?? "APPROVED",
  }
}

type Section = "overview" | "teachers" | "students" | "classes" | "subjects" | "fees" | "parents" | "marksApproval" | "messages"

// ─── Component ────────────────────────────────────────────────────────────────

export default function SchoolAdminDashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [activeSection, setActiveSection] = useState<Section>("overview")
  const [search, setSearch] = useState("")
  const [filters, setFilters] = useState<Record<string, string>>({})
  const setFilter = (key: string, value: string) => setFilters((f) => ({ ...f, [key]: value }))

  // Modals
  const [showAddModal, setShowAddModal] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedItem, setSelectedItem] = useState<any>(null)
  const [showViewModal, setShowViewModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)

  // Form state (shared add/edit) — flat string map plus avatar
  const [form, setForm] = useState<Record<string, string>>({})
  const [studentAvatar, setStudentAvatar] = useState("")
  const [editAvatar, setEditAvatar] = useState("")
  const [formSaving, setFormSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  // Add-Parent form: a parent may be linked to several children at once
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const toggleSelectedStudent = (id: string) =>
    setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  // "My Profile" — self-service avatar for the logged-in admin
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [myProfilePicture, setMyProfilePicture] = useState("")

  // Data
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [parents, setParents] = useState<Parent[]>([])
  const [parentTab, setParentTab] = useState<"PENDING" | "APPROVED">("PENDING")

  // Messages — conversations with parents/teachers (real, persisted via /api/conversations)
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [conversationsLoading, setConversationsLoading] = useState(false)
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const [selectedMessages, setSelectedMessages] = useState<ThreadMessage[]>([])
  const [selectedMessagesLoading, setSelectedMessagesLoading] = useState(false)
  const [messageSending, setMessageSending] = useState(false)
  const [showComposeModal, setShowComposeModal] = useState(false)
  const [composeRole, setComposeRole] = useState<"PARENT" | "TEACHER">("PARENT")
  const [composeTargetIds, setComposeTargetIds] = useState<string[]>([])
  const [composeText, setComposeText] = useState("")
  const [composeSending, setComposeSending] = useState(false)
  const [composeError, setComposeError] = useState("")

  const [dataLoading, setDataLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Current term — school-wide setting that progressively unlocks terms platform-wide
  const [currentTerm, setCurrentTerm] = useState<string>("Term 1")
  const [termSaving, setTermSaving] = useState(false)

  useEffect(() => {
    if (status !== "authenticated") return
    fetchJson("/schools/me")
      .then((s) => setCurrentTerm(s?.currentTerm || "Term 1"))
      .catch(() => {})
  }, [status])

  const changeCurrentTerm = async (term: string) => {
    setTermSaving(true)
    try {
      const res = await apiFetch("/schools/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentTerm: term }),
      })
      if (res.ok) {
        const s = await res.json()
        setCurrentTerm(s.currentTerm)
      }
    } finally {
      setTermSaving(false)
    }
  }

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>, setter: (v: string) => void) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setter(typeof reader.result === "string" ? reader.result : "")
    reader.readAsDataURL(file)
  }

  useEffect(() => {
    if (status === "loading") return
    if (!session) { router.push("/auth/signin"); return }
    if (session.user.role !== "SCHOOL_ADMIN") { router.push("/"); return }
  }, [session, status, router])

  const loadData = useCallback(async () => {
    setDataLoading(true)
    setLoadError(null)
    try {
      const [tt, ss, cc, su, pp] = await Promise.all([
        fetchJson("/teachers"),
        fetchJson("/students"),
        fetchJson("/classes"),
        fetchJson("/subjects"),
        fetchJson("/parents"),
      ])
      const teacherDocs = (tt as RawTeacher[]).map(normalizeTeacher)
      const nameById = new Map(teacherDocs.map((t) => [t.id, t.name]))
      const teacherName = (id: string) => nameById.get(id) ?? "Unassigned"
      setTeachers(teacherDocs)
      setStudents((ss as RawStudent[]).map(normalizeStudent))
      setClasses((cc as RawClass[]).map((c) => normalizeClass(c, teacherName)))
      setSubjects((su as RawSubject[]).map(normalizeSubject))
      setParents((pp as RawParent[]).map(normalizeParent))
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load data")
    } finally {
      setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    if (status === "authenticated" && session?.user.role === "SCHOOL_ADMIN") loadData()
  }, [status, session?.user.role, loadData])

  const stats = {
    totalTeachers: teachers.length,
    totalStudents: students.length,
    totalClasses: classes.length,
    totalSubjects: subjects.length,
  }

  // ── Fees (real API) ──
  const [feeStudents, setFeeStudents] = useState<FeeStudent[]>([])
  const [feeStudentId, setFeeStudentId] = useState("")
  const [feeForm, setFeeForm] = useState<{ currency: string; dueDate: string; items: FeeItemInput[]; paid: string }>({
    currency: "RWF", dueDate: "", items: [], paid: "0",
  })
  const [feeLoading, setFeeLoading] = useState(false)
  const [feeSaving, setFeeSaving] = useState(false)
  const [feeError, setFeeError] = useState<string | null>(null)
  const [feeSaved, setFeeSaved] = useState(false)
  const emptyFeeForm = { currency: "RWF", dueDate: "", items: [] as FeeItemInput[], paid: "0" }

  // Reuse the already-loaded students for the fee picker
  useEffect(() => {
    setFeeStudents(students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}` })))
  }, [students])

  const selectFeeStudent = async (sid: string) => {
    setFeeStudentId(sid)
    setFeeSaved(false)
    setFeeError(null)
    if (!sid) { setFeeForm(emptyFeeForm); return }
    setFeeLoading(true)
    try {
      const res = await apiFetch(`/fees?studentId=${sid}`)
      const fee = res.ok ? ((await res.json()) as RawFeeDoc | null) : null
      setFeeForm(
        fee
          ? {
              currency: fee.currency ?? "RWF",
              dueDate: fee.dueDate ?? "",
              items: (fee.items ?? []).map((it) => ({ item: it.item, amount: String(it.amount), term: it.term })),
              paid: String(fee.paid ?? 0),
            }
          : emptyFeeForm
      )
    } catch {
      setFeeForm(emptyFeeForm)
    } finally {
      setFeeLoading(false)
    }
  }

  const saveFee = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!feeStudentId) { setFeeError("Select a student first"); return }
    setFeeSaving(true)
    setFeeError(null)
    setFeeSaved(false)
    try {
      const items = feeForm.items
        .filter((it) => it.item.trim())
        .map((it) => ({ item: it.item.trim(), amount: Number(it.amount) || 0, term: it.term.trim() }))
      const res = await apiFetch("/fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: feeStudentId,
          currency: feeForm.currency.trim() || "RWF",
          dueDate: feeForm.dueDate || undefined,
          items,
          paid: Number(feeForm.paid) || 0,
        }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to save fees")
      }
      setFeeSaved(true)
    } catch (err) {
      setFeeError(err instanceof Error ? err.message : "Failed to save fees")
    } finally {
      setFeeSaving(false)
    }
  }

  const feeFormTotal = feeForm.items.reduce((a, it) => a + (Number(it.amount) || 0), 0)
  const feeFormPaid = Number(feeForm.paid) || 0
  const feeFormBalance = feeFormTotal - feeFormPaid

  // ── CRUD ──

  const openAdd = () => { setForm({}); setStudentAvatar(""); setSelectedStudentIds([]); setFormError(null); setShowAddModal(true) }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openEdit = (item: any) => {
    setSelectedItem(item)
    setFormError(null)
    if (activeSection === "teachers") setForm({ name: item.name, email: item.email })
    else if (activeSection === "students") { setForm({ firstName: item.firstName, lastName: item.lastName, email: item.email || "", classId: item.classId || "" }); setEditAvatar(item.profilePicture || "") }
    else if (activeSection === "classes") setForm({ name: item.name, grade: item.grade, teacherId: item.teacherId || "" })
    else if (activeSection === "subjects") setForm({ name: item.name, code: item.code, teacherId: item.teacherId || "" })
    setShowEditModal(true)
  }

  const endpointFor = (s: Section) =>
    s === "teachers" ? "/teachers" : s === "students" ? "/students" : s === "classes" ? "/classes" : s === "parents" ? "/parents" : "/subjects"

  const buildBody = (s: Section, avatar: string) => {
    if (s === "teachers") return { name: form.name, email: form.email, password: form.password }
    // null clears a field on edit (the API treats a missing field as "unchanged").
    if (s === "students") return { firstName: form.firstName, lastName: form.lastName, email: form.email || null, classId: form.classId || null, profilePicture: avatar || null }
    if (s === "classes") return { name: form.name, grade: form.grade, teacherId: form.teacherId || null }
    if (s === "parents") return { name: form.name, email: form.email, password: form.password, phone: form.phone, studentIds: selectedStudentIds }
    return { name: form.name, code: form.code, teacherId: form.teacherId || null }
  }

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormSaving(true)
    setFormError(null)
    try {
      const res = await apiFetch(endpointFor(activeSection), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody(activeSection, studentAvatar)),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to save")
      }
      setShowAddModal(false)
      await loadData()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save")
    } finally {
      setFormSaving(false)
    }
  }

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedItem) return
    setFormSaving(true)
    setFormError(null)
    try {
      const res = await apiFetch(`${endpointFor(activeSection)}/${selectedItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody(activeSection, editAvatar)),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to update")
      }
      setShowEditModal(false)
      await loadData()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to update")
    } finally {
      setFormSaving(false)
    }
  }

  const removeItem = async (section: Section, id: string, label: string) => {
    if (!confirm(`Remove ${label}? This cannot be undone.`)) return
    try {
      const res = await apiFetch(`${endpointFor(section)}/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to delete")
      }
      await loadData()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete")
    }
  }

  const patchParentStatus = async (id: string, status: "APPROVED" | "REJECTED") => {
    try {
      const res = await apiFetch(`/parents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to update parent")
      }
      await loadData()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update parent")
    }
  }

  const unreadCount = conversations.filter(isUnread).length

  const loadConversations = useCallback(async () => {
    setConversationsLoading(true)
    try {
      const data = await fetchJson("/conversations")
      setConversations(Array.isArray(data) ? data : [])
    } catch {
      // silently fail — messages are non-critical
    } finally {
      setConversationsLoading(false)
    }
  }, [])

  useEffect(() => {
    if ((activeSection === "messages" || activeSection === "overview") && status === "authenticated") loadConversations()
  }, [activeSection, status, loadConversations])

  const selectConversation = async (id: string) => {
    setSelectedConversationId(id)
    setSelectedMessagesLoading(true)
    try {
      const data = await fetchJson(`/conversations/${id}/messages`)
      setSelectedMessages(Array.isArray(data) ? data : [])
      await apiFetch(`/conversations/${id}/read`, { method: "PATCH" })
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, adminLastReadAt: new Date().toISOString() } : c)))
    } catch {
      // ignore
    } finally {
      setSelectedMessagesLoading(false)
    }
  }

  const sendMessageInSelected = async (text: string) => {
    if (!selectedConversationId) return
    setMessageSending(true)
    try {
      const res = await apiFetch(`/conversations/${selectedConversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      })
      if (!res.ok) return
      const created = await res.json()
      setSelectedMessages((prev) => [...prev, created])
      loadConversations()
    } finally {
      setMessageSending(false)
    }
  }

  const composeCandidates = composeRole === "PARENT" ? parents.filter((p) => p.status === "APPROVED") : teachers

  const toggleComposeTarget = (id: string) =>
    setComposeTargetIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const toggleSelectAllComposeTargets = () =>
    setComposeTargetIds((ids) =>
      ids.length === composeCandidates.length ? [] : composeCandidates.map((c) => c.id)
    )

  const submitCompose = async () => {
    const text = composeText.trim()
    if (!text || composeTargetIds.length === 0) return
    setComposeSending(true)
    setComposeError("")
    try {
      const res = await apiFetch("/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, toRole: composeRole, toIds: composeTargetIds }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to send message")
      }
      const { sentCount, conversations: sentConversations, failed } = await res.json()
      setShowComposeModal(false)
      setComposeText("")
      setComposeTargetIds([])
      await loadConversations()
      if (sentCount === 1) {
        const conv = sentConversations[0] as { id: string }
        await selectConversation(conv.id)
      }
      if (failed?.length > 0) {
        alert(`Sent to ${sentCount}, but failed for ${failed.length} recipient(s).`)
      }
    } catch (err) {
      setComposeError(err instanceof Error ? err.message : "Failed to send message")
    } finally {
      setComposeSending(false)
    }
  }

  // ── Marks approval ──
  interface PendingBatch {
    classId: string; className: string; grade: string
    subjectId: string; subjectName: string; subjectCode: string
    teacherName: string; term: string; year: string; count: number
  }
  const [pendingBatches, setPendingBatches] = useState<PendingBatch[]>([])
  const [pendingLoading, setPendingLoading] = useState(false)
  const [approvingKey, setApprovingKey] = useState<string | null>(null)

  const batchKey = (b: PendingBatch) => `${b.classId}|${b.subjectId}|${b.term}|${b.year}`

  const loadPendingMarks = useCallback(async () => {
    setPendingLoading(true)
    try {
      const data = await fetchJson("/marks/pending")
      setPendingBatches(Array.isArray(data) ? data : [])
    } catch {
      // non-critical — leave the previous list in place
    } finally {
      setPendingLoading(false)
    }
  }, [])

  useEffect(() => {
    if ((activeSection === "marksApproval" || activeSection === "overview") && status === "authenticated") loadPendingMarks()
  }, [activeSection, status, loadPendingMarks])

  const approveBatch = async (b: PendingBatch) => {
    setApprovingKey(batchKey(b))
    try {
      const res = await apiFetch("/marks/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: b.classId, subjectId: b.subjectId, term: b.term, year: b.year }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to approve")
      }
      setPendingBatches((prev) => prev.filter((x) => batchKey(x) !== batchKey(b)))
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to approve")
    } finally {
      setApprovingKey(null)
    }
  }

  // ── My profile (self-service avatar, email, password) ──
  useEffect(() => {
    if (status === "loading") return
    fetchJson("/users/me")
      .then((u) => setMyProfilePicture(u?.profilePicture || ""))
      .catch(() => {})
  }, [status])



  const menuItems = [
    { id: "overview", label: "Overview", icon: Squares2X2Icon },
    { id: "teachers", label: "Teachers", icon: UserGroupIcon },
    { id: "students", label: "Students", icon: AcademicCapIcon },
    { id: "classes", label: "Classes", icon: RectangleGroupIcon },
    { id: "subjects", label: "Subjects", icon: BookOpenIcon },
    { id: "fees", label: "Fees", icon: BanknotesIcon },
    { id: "parents", label: "Parents", icon: HomeModernIcon },
    { id: "marksApproval", label: "Marks Approval", icon: CheckCircleIcon, badge: pendingBatches.length },
    { id: "messages", label: "Messages", icon: ChatBubbleLeftRightIcon, badge: unreadCount },
  ] as const

  const q = search.toLowerCase()
  const matchOrNone = (want: string | undefined, value: string | undefined | null) => !want || (want === "none" ? !value : value === want)
  const filteredTeachers = teachers
    .filter((t) => t.name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q))
    .filter((t) => !filters.tClass || (filters.tClass === "none" ? t.classes.length === 0 : t.classes.includes(filters.tClass)))
  const filteredStudents = students
    .filter((s) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) || (s.email || "").toLowerCase().includes(q) || s.admissionCode.toLowerCase().includes(q))
    .filter((s) => matchOrNone(filters.sClass, s.classId))
  const filteredClasses = classes
    .filter((c) => c.name.toLowerCase().includes(q) || c.grade.toLowerCase().includes(q) || c.teacher.toLowerCase().includes(q))
    .filter((c) => !filters.grade || c.grade === filters.grade)
  const filteredSubjects = subjects
    .filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
    .filter((s) => matchOrNone(filters.subTeacher, s.teacherId))
  const filteredParents = parents
    .filter((p) => (parentTab === "PENDING" ? p.status === "PENDING" : p.status !== "PENDING"))
    .filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
    .filter((p) => !filters.pStatus || p.status === filters.pStatus)
  const pendingParentCount = parents.filter((p) => p.status === "PENDING").length
  const teachersPage = usePaged(filteredTeachers)
  const studentsPage = usePaged(filteredStudents)
  const classesPage = usePaged(filteredClasses)
  const subjectsPage = usePaged(filteredSubjects)
  const parentsPage = usePaged(filteredParents)

  if (status !== "authenticated") return <FullPageSpinner />

  const sectionNoun = activeSection === "teachers" ? "Teacher" : activeSection === "students" ? "Student" : activeSection === "classes" ? "Class" : activeSection === "parents" ? "Parent" : "Subject"
  const sectionTitle = activeSection === "overview" ? "Dashboard" : menuItems.find((m) => m.id === activeSection)?.label ?? ""
  const openProfile = () => setShowProfileModal(true)

  // Header search: quick actions, then every student, teacher and class by name.
  const goAdd = (section: Section) => { setActiveSection(section); setSearch(""); setFilters({}); openAdd() }
  const viewRecord = (section: Section, item: unknown) => { setActiveSection(section); setSelectedItem(item); setShowViewModal(true) }
  const quickActions: QuickAction[] = [
    { id: "add-student", label: "Add a student", group: "Quick actions", icon: AcademicCapIcon, suggested: true, keywords: "new enrol create", run: () => goAdd("students") },
    { id: "add-teacher", label: "Add a teacher", group: "Quick actions", icon: UserGroupIcon, suggested: true, keywords: "new staff create", run: () => goAdd("teachers") },
    { id: "add-class", label: "Add a class", group: "Quick actions", icon: RectangleGroupIcon, keywords: "new create", run: () => goAdd("classes") },
    { id: "add-subject", label: "Add a subject", group: "Quick actions", icon: BookOpenIcon, keywords: "new create course", run: () => goAdd("subjects") },
    { id: "add-parent", label: "Add a parent", group: "Quick actions", icon: HomeModernIcon, keywords: "new create guardian", run: () => goAdd("parents") },
    { id: "approve-marks", label: "Approve marks", group: "Quick actions", icon: CheckCircleIcon, suggested: pendingBatches.length > 0,
      hint: pendingBatches.length ? `${pendingBatches.length} waiting` : undefined, keywords: "results grades", run: () => setActiveSection("marksApproval") },
    { id: "parent-apps", label: "Review parent applications", group: "Quick actions", icon: HomeModernIcon, suggested: pendingParentCount > 0,
      hint: pendingParentCount ? `${pendingParentCount} waiting` : undefined, keywords: "approve pending", run: () => { setActiveSection("parents"); setParentTab("PENDING") } },
    { id: "record-fees", label: "Record school fees", group: "Quick actions", icon: BanknotesIcon, keywords: "payment money", run: () => setActiveSection("fees") },
    { id: "new-message", label: "Write a message", group: "Quick actions", icon: ChatBubbleLeftRightIcon, keywords: "send compose parent teacher",
      run: () => { setActiveSection("messages"); setShowComposeModal(true); setComposeError(""); setComposeTargetIds([]) } },
    ...TERM_ORDER.filter((t) => t !== currentTerm).map((t) => ({
      id: `term-${t}`, label: `Switch current term to ${t}`, group: "Quick actions", icon: Squares2X2Icon, keywords: "term semester", run: () => changeCurrentTerm(t),
    })),
    ...students.map((st) => ({ id: `student-${st.id}`, label: `${st.firstName} ${st.lastName}`, group: "Students", icon: AcademicCapIcon,
      hint: [st.className, st.admissionCode].filter(Boolean).join(" · "), keywords: st.admissionCode, run: () => viewRecord("students", st) })),
    ...teachers.map((t) => ({ id: `teacher-${t.id}`, label: t.name, group: "Teachers", icon: UserGroupIcon, hint: t.email, keywords: t.email, run: () => viewRecord("teachers", t) })),
    ...classes.map((c) => ({ id: `class-${c.id}`, label: c.name, group: "Classes", icon: RectangleGroupIcon, hint: `${c.grade} · ${c.students} students`, run: () => viewRecord("classes", c) })),
  ]
  const pendingMarkCount = pendingBatches.reduce((n, b) => n + b.count, 0)
  const todo = [
    pendingBatches.length > 0 && `${pendingBatches.length} mark ${pendingBatches.length === 1 ? "batch" : "batches"} to approve`,
    pendingParentCount > 0 && `${pendingParentCount} parent ${pendingParentCount === 1 ? "application" : "applications"}`,
    unreadCount > 0 && `${unreadCount} unread ${unreadCount === 1 ? "message" : "messages"}`,
  ].filter(Boolean) as string[]

  return (
    <DashboardShell
      role="School admin"
      nav={menuItems}
      active={activeSection}
      onNavigate={(id) => { setActiveSection(id as Section); setSearch(""); setFilters({}) }}
      title={sectionTitle}
      subtitle={`${currentTerm} · ${stats.totalStudents} students`}
      user={{ name: session?.user?.name ?? "Admin", picture: myProfilePicture }}
      onProfileClick={openProfile}
      actions={quickActions}
      messages={{ unread: unreadCount > 0, onClick: () => setActiveSection("messages") }}
      topbarExtra={
        <label className="flex items-center gap-2 rounded-full bg-white py-1 pl-4 pr-1 text-xs font-semibold text-slate-500 shadow-sm ring-1 ring-slate-900/5">
          Current term
          <select
            value={currentTerm}
            disabled={termSaving}
            onChange={(e) => changeCurrentTerm(e.target.value)}
            className="rounded-full bg-indigo-50 px-3 py-1.5 text-sm font-bold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            {TERM_ORDER.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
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
                    name={session?.user?.name ?? "Admin"}
                    action={pendingBatches.length > 0
                      ? <WelcomeAction onClick={() => setActiveSection("marksApproval")}>Review marks</WelcomeAction>
                      : pendingParentCount > 0
                        ? <WelcomeAction onClick={() => { setActiveSection("parents"); setParentTab("PENDING") }}>Review parents</WelcomeAction>
                        : undefined}
                  >
                    {todo.length > 0
                      ? <>Waiting for you: <strong className="text-indigo-700">{todo.join(", ")}</strong>.</>
                      : <>You are all caught up. Here is how your school looks in {currentTerm}.</>}
                  </WelcomeCard>

                  <StatGrid>
                    <StatCard label="Students" value={stats.totalStudents} icon={AcademicCapIcon} tone="indigo" />
                    <StatCard label="Teachers" value={stats.totalTeachers} icon={UserGroupIcon} tone="sky" />
                    <StatCard label="Classes" value={stats.totalClasses} icon={RectangleGroupIcon} tone="violet" />
                    <StatCard label="Subjects" value={stats.totalSubjects} icon={BookOpenIcon} tone="amber" />
                  </StatGrid>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <Panel title="Students per class" action={<PanelLink onClick={() => setActiveSection("classes")}>All classes</PanelLink>}>
                      <BarChart data={classes.map((c) => ({ label: c.name, value: c.students }))} empty="No classes yet." />
                    </Panel>
                    <Panel title="School at a glance">
                      <div className="grid grid-cols-2 gap-y-6">
                        <Ring value={stats.totalStudents ? (students.filter((s) => s.classId).length / stats.totalStudents) * 100 : 0} label="Students in a class" />
                        <Ring value={classes.length ? (classes.filter((c) => c.teacherId).length / classes.length) * 100 : 0} label="Classes with a teacher" />
                        <Ring value={subjects.length ? (subjects.filter((s) => s.teacherId).length / subjects.length) * 100 : 0} label="Subjects with a teacher" />
                        <Ring value={parents.length ? (parents.filter((p) => p.status === "APPROVED").length / parents.length) * 100 : 0} label="Parents approved" />
                      </div>
                    </Panel>
                  </div>
                </div>

                <div className="space-y-6">
                  <Panel title="Marks to approve" action={<PanelLink onClick={() => setActiveSection("marksApproval")}>See all</PanelLink>}>
                    {pendingBatches.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-400">No marks waiting for approval.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {pendingBatches.slice(0, 4).map((b) => (
                          <ListRow key={batchKey(b)}
                            leading={<IconDot icon={CheckCircleIcon} tone="amber" />}
                            title={`${b.subjectName} · ${b.className}`}
                            sub={`${b.teacherName} · ${b.term} ${b.year}`}
                            trailing={<span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">{b.count}</span>} />
                        ))}
                        <p className="pt-1 text-xs text-slate-400">{pendingMarkCount} marks in total</p>
                      </div>
                    )}
                  </Panel>

                  <Panel title="Newest students" action={<PanelLink onClick={() => setActiveSection("students")}>See all</PanelLink>}>
                    {students.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-400">No students yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {students.slice(0, 4).map((s) => (
                          <ListRow key={s.id}
                            leading={<Avatar name={`${s.firstName} ${s.lastName}`} picture={s.profilePicture} className="h-10 w-10 text-xs" />}
                            title={`${s.firstName} ${s.lastName}`}
                            sub={s.className || "No class yet"}
                            trailing={<span className="text-[11px] text-slate-400">{s.joinedDate}</span>} />
                        ))}
                      </div>
                    )}
                  </Panel>
                </div>
              </div>
            )}

            {/* ── Teachers ── */}
            {activeSection === "teachers" && (
              <div className="space-y-6">

                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="Teachers"
                    count={teachers.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search teachers…"
                    right={<button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700"><PlusIcon className="h-4 w-4" /> Add teacher</button>}
                    filters={<><FilterSelect label="Class" value={filters.tClass ?? ""} onChange={(v) => setFilter("tClass", v)} options={[{ value: "none", label: "No class" }, ...classes.map((c) => ({ value: c.name, label: c.name }))]} /></>}
                    onClear={search || filters.tClass ? () => { setSearch(""); setFilters({}) } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teacher</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Classes</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Joined</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {teachersPage.items.map((t) => (
                          <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center">
                                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center">
                                  <span className="text-sm font-medium text-indigo-600">{t.name.charAt(0)}</span>
                                </div>
                                <div className="ml-3">
                                  <p className="text-sm font-medium text-gray-900">{t.name}</p>
                                  <p className="text-xs text-gray-500">{t.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-1">
                                {t.classes.length ? t.classes.map((c) => (
                                  <span key={c} className="inline-flex px-2 py-0.5 text-xs rounded-full bg-indigo-100 text-indigo-800">{c}</span>
                                )) : <span className="text-xs text-gray-400">None</span>}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500">{t.joinedDate}</td>
                            <td className="px-6 py-4 text-right">
                              <RowActions>
                                <RowAction kind="view" onClick={() => { setSelectedItem(t); setShowViewModal(true) }} />
                                <RowAction kind="edit" onClick={() => openEdit(t)} />
                                <RowAction kind="delete" label="Remove" onClick={() => removeItem("teachers", t.id, t.name)} />
                              </RowActions>
                            </td>
                          </tr>
                        ))}
                        {filteredTeachers.length === 0 && (
                          <tr><td colSpan={4} className="px-6 py-8 text-center text-sm text-gray-400">No teachers found.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={teachersPage} noun="teachers" />
                </div>
              </div>
            )}

            {/* ── Students ── */}
            {activeSection === "students" && (
              <div className="space-y-6">

                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="Students"
                    count={students.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search students…"
                    right={<button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700"><PlusIcon className="h-4 w-4" /> Add student</button>}
                    filters={<><FilterSelect label="Class" value={filters.sClass ?? ""} onChange={(v) => setFilter("sClass", v)} options={[{ value: "none", label: "No class" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]} /></>}
                    onClear={search || filters.sClass ? () => { setSearch(""); setFilters({}) } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Class</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Admission Code</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Joined</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {studentsPage.items.map((s) => (
                          <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center">
                                <div className="h-10 w-10 rounded-full bg-indigo-100 bg-cover bg-center flex items-center justify-center overflow-hidden"
                                  style={s.profilePicture ? { backgroundImage: `url(${s.profilePicture})` } : undefined}>
                                  {!s.profilePicture && <span className="text-sm font-medium text-indigo-600">{s.firstName.charAt(0)}</span>}
                                </div>
                                <div className="ml-3">
                                  <p className="text-sm font-medium text-gray-900">{s.firstName} {s.lastName}</p>
                                  <p className="text-xs text-gray-500">{s.email || "No email"}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">{s.className}</span>
                            </td>
                            <td className="px-6 py-4">
                              <code className="text-xs font-mono bg-gray-100 px-2 py-1 rounded">{s.admissionCode}</code>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500">{s.joinedDate}</td>
                            <td className="px-6 py-4 text-right">
                              <RowActions>
                                <RowAction kind="view" onClick={() => { setSelectedItem(s); setShowViewModal(true) }} />
                                <RowAction kind="edit" onClick={() => openEdit(s)} />
                                <RowAction kind="delete" label="Remove" onClick={() => removeItem("students", s.id, `${s.firstName} ${s.lastName}`)} />
                              </RowActions>
                            </td>
                          </tr>
                        ))}
                        {filteredStudents.length === 0 && (
                          <tr><td colSpan={5} className="px-6 py-8 text-center text-sm text-gray-400">No students found.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={studentsPage} noun="students" />
                </div>
              </div>
            )}

            {/* ── Classes ── */}
            {activeSection === "classes" && (
              <div className="space-y-6">

                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="Classes"
                    count={classes.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search classes…"
                    right={<button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700"><PlusIcon className="h-4 w-4" /> Add class</button>}
                    filters={<><FilterSelect label="Grade" value={filters.grade ?? ""} onChange={(v) => setFilter("grade", v)} options={[...new Set(classes.map((c) => c.grade))].map((g) => ({ value: g, label: g }))} /></>}
                    onClear={search || filters.grade ? () => { setSearch(""); setFilters({}) } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Class</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Grade</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Class teacher</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Students</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {classesPage.items.map((c) => (
                          <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center">
                                <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center">
                                  <AcademicCapIcon className="h-5 w-5 text-indigo-600" />
                                </div>
                                <p className="ml-3 text-sm font-medium text-gray-900">{c.name}</p>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{c.grade}</span>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600">
                              {c.teacher && c.teacher !== "Unassigned" ? c.teacher : <span className="text-gray-400">Unassigned</span>}
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                                <UserGroupIcon className="h-3.5 w-3.5" />{c.students}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <RowActions>
                                <RowAction kind="view" onClick={() => { setSelectedItem(c); setShowViewModal(true) }} />
                                <RowAction kind="edit" onClick={() => openEdit(c)} />
                                <RowAction kind="delete" onClick={() => removeItem("classes", c.id, c.name)} />
                              </RowActions>
                            </td>
                          </tr>
                        ))}
                        {filteredClasses.length === 0 && (
                          <EmptyRow colSpan={5}>{classes.length === 0 ? "No classes yet." : "No classes match these filters."}</EmptyRow>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={classesPage} noun="classes" />
                </div>
              </div>
            )}

            {/* ── Subjects ── */}
            {activeSection === "subjects" && (
              <div className="space-y-6">

                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="Subjects"
                    count={subjects.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search subjects…"
                    right={<button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700"><PlusIcon className="h-4 w-4" /> Add subject</button>}
                    filters={<><FilterSelect label="Teacher" value={filters.subTeacher ?? ""} onChange={(v) => setFilter("subTeacher", v)} options={[{ value: "none", label: "Unassigned" }, ...teachers.map((t) => ({ value: t.id, label: t.name }))]} /></>}
                    onClear={search || filters.subTeacher ? () => { setSearch(""); setFilters({}) } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Code</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teacher</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {subjectsPage.items.map((s) => (
                          <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center">
                                <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                                  <BookOpenIcon className="h-5 w-5 text-orange-600" />
                                </div>
                                <p className="ml-3 text-sm font-medium text-gray-900">{s.name}</p>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{s.code}</span>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600">{s.teacher}</td>
                            <td className="px-6 py-4 text-right">
                              <RowActions>
                                <RowAction kind="view" onClick={() => { setSelectedItem(s); setShowViewModal(true) }} />
                                <RowAction kind="edit" onClick={() => openEdit(s)} />
                                <RowAction kind="delete" onClick={() => removeItem("subjects", s.id, s.name)} />
                              </RowActions>
                            </td>
                          </tr>
                        ))}
                        {filteredSubjects.length === 0 && (
                          <tr><td colSpan={4} className="px-6 py-8 text-center text-sm text-gray-400">No subjects found.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={subjectsPage} noun="subjects" />
                </div>
              </div>
            )}

            {/* ── Parents ── */}
            {activeSection === "parents" && (
              <div className="space-y-6">
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="Parents"
                    count={parents.length}
                    search={search}
                    onSearch={setSearch}
                    placeholder="Search parents…"
                    right={<>
                      <div className="inline-flex rounded-full bg-slate-100 p-1" role="group" aria-label="Show">
                        {(["PENDING", "APPROVED"] as const).map((tab) => (
                          <button key={tab} type="button" onClick={() => setParentTab(tab)} aria-pressed={parentTab === tab}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${parentTab === tab ? "bg-white text-indigo-700 shadow" : "text-slate-500 hover:text-slate-800"}`}>
                            {tab === "PENDING" ? `Applications${pendingParentCount ? ` (${pendingParentCount})` : ""}` : "Linked parents"}
                          </button>
                        ))}
                      </div>
                      <button onClick={openAdd} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700"><PlusIcon className="h-4 w-4" /> Add parent</button>
                    </>}
                    filters={parentTab === "APPROVED" ? <FilterSelect label="Status" value={filters.pStatus ?? ""} onChange={(v) => setFilter("pStatus", v)} options={[{ value: "APPROVED", label: "Approved" }, { value: "REJECTED", label: "Rejected" }]} /> : undefined}
                    onClear={search || filters.pStatus ? () => { setSearch(""); setFilters({}) } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Parent</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Phone</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Linked Students</th>
                          {parentTab === "APPROVED" && (
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                          )}
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Joined</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {parentsPage.items.map((p) => (
                          <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center">
                                <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                                  <span className="text-sm font-medium text-purple-600">{p.name.charAt(0)}</span>
                                </div>
                                <div className="ml-3">
                                  <p className="text-sm font-medium text-gray-900">{p.name}</p>
                                  <p className="text-xs text-gray-500">{p.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-700">{p.phone || "—"}</td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-1">
                                {p.students.length ? p.students.map((s) => (
                                  <span key={s.id} className="inline-flex px-2 py-0.5 text-xs rounded-full bg-indigo-100 text-indigo-800">{s.firstName} {s.lastName}</span>
                                )) : <span className="text-xs text-gray-400">None</span>}
                              </div>
                            </td>
                            {parentTab === "APPROVED" && (
                              <td className="px-6 py-4">
                                <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${p.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>{p.status}</span>
                              </td>
                            )}
                            <td className="px-6 py-4 text-sm text-gray-500">{p.joinedDate}</td>
                            <td className="px-6 py-4 text-right">
                              <RowActions>
                                {p.status === "PENDING" && (
                                  <>
                                    <RowAction kind="approve" onClick={() => patchParentStatus(p.id, "APPROVED")} />
                                    <RowAction kind="reject" onClick={() => patchParentStatus(p.id, "REJECTED")} />
                                  </>
                                )}
                                {p.status === "REJECTED" && (
                                  <RowAction kind="approve" onClick={() => patchParentStatus(p.id, "APPROVED")} />
                                )}
                                <RowAction kind="delete" label="Remove" onClick={() => removeItem("parents", p.id, p.name)} />
                              </RowActions>
                            </td>
                          </tr>
                        ))}
                        {filteredParents.length === 0 && (
                          <tr><td colSpan={parentTab === "APPROVED" ? 6 : 5} className="px-6 py-8 text-center text-sm text-gray-400">{parentTab === "PENDING" ? "No pending applications." : "No parents found."}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={parentsPage} noun="parents" />
                </div>
              </div>
            )}

            {/* ── Marks Approval ── */}
            {activeSection === "marksApproval" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-extrabold tracking-tight text-slate-900">Marks Approval</h3>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Marks a teacher uploads stay pending until you release them — parents only see marks after approval.
                  </p>
                </div>

                {pendingLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
                  </div>
                ) : (
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="dash-table min-w-full">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Class</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teacher</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Term / Year</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Marks</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {pendingBatches.map((b) => (
                            <tr key={batchKey(b)} className="hover:bg-gray-50 transition-colors">
                              <td className="px-6 py-4 text-sm font-medium text-gray-900">{b.className} <span className="text-gray-400 font-normal">({b.grade})</span></td>
                              <td className="px-6 py-4 text-sm text-gray-700">{b.subjectName} <span className="text-gray-400">({b.subjectCode})</span></td>
                              <td className="px-6 py-4 text-sm text-gray-700">{b.teacherName}</td>
                              <td className="px-6 py-4 text-sm text-gray-700">{b.term} / {b.year}</td>
                              <td className="px-6 py-4">
                                <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded-full bg-orange-100 text-orange-800">{b.count} pending</span>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <RowActions><RowAction kind="approve" onClick={() => approveBatch(b)} busy={approvingKey === batchKey(b)} label={approvingKey === batchKey(b) ? "Approving…" : "Approve"} /></RowActions>
                              </td>
                            </tr>
                          ))}
                          {pendingBatches.length === 0 && (
                            <tr><td colSpan={6} className="px-6 py-8 text-center text-sm text-gray-400">Nothing pending — all uploaded marks are approved.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Messages ── */}
            {activeSection === "messages" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight text-slate-900">Messages</h3>
                    {unreadCount > 0 && (
                      <p className="text-sm text-gray-500 mt-0.5">{unreadCount} unread conversation{unreadCount > 1 ? "s" : ""}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => { setShowComposeModal(true); setComposeError(""); setComposeTargetIds([]) }}
                      className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      <PlusCircleIcon className="h-4 w-4 mr-1.5" />
                      New message
                    </button>
                    <button onClick={loadConversations} className="text-sm text-indigo-600 hover:underline">Refresh</button>
                  </div>
                </div>

                {conversationsLoading ? (
                  <div className="flex justify-center py-16">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-1">
                      <ConversationList
                        conversations={conversations}
                        selectedId={selectedConversationId ?? undefined}
                        onSelect={selectConversation}
                      />
                    </div>
                    <div className="lg:col-span-2">
                      {selectedConversationId ? (
                        selectedMessagesLoading ? (
                          <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-12 text-center text-sm text-gray-400">Loading…</div>
                        ) : (
                          <MessageThread
                            messages={selectedMessages}
                            currentUserId={session!.user.id}
                            onSend={sendMessageInSelected}
                            sending={messageSending}
                            accent="green"
                            placeholder="Write a reply…"
                          />
                        )
                      ) : (
                        <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-12 text-center">
                          <ChatBubbleLeftRightIcon className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                          <p className="text-sm text-gray-500">Select a conversation, or start a new one.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Fees ── */}
            {activeSection === "fees" && (
              <div className="space-y-6">
                <h3 className="text-xl font-extrabold tracking-tight text-slate-900">School Fees</h3>
                <p className="text-sm text-gray-500 -mt-3">Set each student&apos;s fee structure and record how much they have paid. Parents see this on their portal.</p>

                {feeError && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">{feeError}</div>
                )}

                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Student</label>
                  <select value={feeStudentId} onChange={(e) => selectFeeStudent(e.target.value)} disabled={feeLoading}
                    className="w-full md:w-1/2 px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="">{feeLoading ? "Loading…" : "Select a student…"}</option>
                    {feeStudents.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                  </select>
                </div>

                {feeStudentId && (
                  <form onSubmit={saveFee} className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                        <input type="text" value={feeForm.currency} onChange={(e) => setFeeForm((f) => ({ ...f, currency: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
                        <input type="date" value={feeForm.dueDate} onChange={(e) => setFeeForm((f) => ({ ...f, dueDate: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Amount Paid</label>
                        <input type="number" min="0" value={feeForm.paid} onChange={(e) => setFeeForm((f) => ({ ...f, paid: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-sm font-medium text-gray-700">Fee Items</label>
                        <button type="button" onClick={() => setFeeForm((f) => ({ ...f, items: [...f.items, { item: "", amount: "", term: "" }] }))}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-green-700 bg-green-50 rounded-md hover:bg-indigo-100 transition-colors">
                          <PlusIcon className="h-4 w-4 mr-1" /> Add Item
                        </button>
                      </div>
                      {feeForm.items.length === 0 ? (
                        <p className="text-sm text-gray-400 py-4 text-center border border-dashed border-gray-200 rounded-lg">No fee items yet. Add one to start.</p>
                      ) : (
                        <div className="space-y-2">
                          {feeForm.items.map((it, i) => (
                            <div key={i} className="grid grid-cols-12 gap-2 items-center">
                              <input type="text" value={it.item} onChange={(e) => setFeeForm((f) => ({ ...f, items: f.items.map((x, j) => j === i ? { ...x, item: e.target.value } : x) }))}
                                placeholder="Item (e.g. Tuition)" className="col-span-5 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                              <input type="text" value={it.term} onChange={(e) => setFeeForm((f) => ({ ...f, items: f.items.map((x, j) => j === i ? { ...x, term: e.target.value } : x) }))}
                                placeholder="Term" className="col-span-3 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                              <input type="number" min="0" value={it.amount} onChange={(e) => setFeeForm((f) => ({ ...f, items: f.items.map((x, j) => j === i ? { ...x, amount: e.target.value } : x) }))}
                                placeholder="Amount" className="col-span-3 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                              <button type="button" onClick={() => setFeeForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}
                                className="col-span-1 flex justify-center text-gray-400 hover:text-red-600 transition-colors" aria-label="Remove item">
                                <TrashIcon className="h-5 w-5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-4 border-t border-gray-100 pt-4">
                      <div>
                        <p className="text-xs text-gray-500">Total Due</p>
                        <p className="text-lg font-semibold text-gray-900">{feeForm.currency} {feeFormTotal.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Paid</p>
                        <p className="text-lg font-semibold text-gray-900">{feeForm.currency} {feeFormPaid.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Balance</p>
                        <p className={`text-lg font-semibold ${feeFormBalance <= 0 ? "text-green-700" : "text-orange-700"}`}>
                          {feeForm.currency} {feeFormBalance.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-gray-100 pt-4">
                      <div className="text-sm">{feeSaved && <span className="text-green-600">Fees saved ✓</span>}</div>
                      <button type="submit" disabled={feeSaving}
                        className="px-6 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                        {feeSaving ? "Saving…" : "Save Fees"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

              </>
            )}


      {/* ── Add Modal ── */}
      {showAddModal && (
        <Drawer title={<>Add {sectionNoun}</>} onClose={() => setShowAddModal(false)} size="md">

        <form className="space-y-4" onSubmit={submitAdd}>
          {(activeSection === "teachers" || activeSection === "parents") && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input type="text" required value={form.name || ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder={activeSection === "parents" ? "Jane Doe" : "Alice Johnson"} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input type="email" required value={form.email || ""} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder={activeSection === "parents" ? "parent@email.com" : "teacher@school.edu"} />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
                <input type="password" required value={form.password || ""} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="••••••••" />
              </div>
              {activeSection === "parents" && (
                <>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                    <input type="tel" required value={form.phone || ""} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="+250 7XX XXX XXX" />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Link to Students <span className="text-gray-400 font-normal">(a parent can have more than one child)</span>
                    </label>
                    <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-gray-100">
                      {students.length === 0 && <p className="px-3 py-2 text-sm text-gray-400">No students yet.</p>}
                      {students.map((s) => (
                        <label key={s.id} className="flex items-center px-3 py-2 text-sm hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(s.id)}
                            onChange={() => toggleSelectedStudent(s.id)}
                            className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                          />
                          <span className="ml-2 text-gray-700">{s.firstName} {s.lastName}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeSection === "students" && (
            <>
              <div className="flex items-center space-x-4">
                <div className="h-16 w-16 rounded-full bg-indigo-100 bg-cover bg-center flex items-center justify-center overflow-hidden"
                  style={studentAvatar ? { backgroundImage: `url(${studentAvatar})` } : undefined}>
                  {!studentAvatar && <AcademicCapIcon className="h-7 w-7 text-indigo-600" />}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Profile Picture</label>
                  <input type="file" accept="image/*" onChange={(e) => handleAvatarChange(e, setStudentAvatar)} className="text-sm text-gray-600" />
                  {studentAvatar && <button type="button" onClick={() => setStudentAvatar("")} className="ml-2 text-xs text-red-600 hover:underline">Remove</button>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
                  <input type="text" required value={form.firstName || ""} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Emma" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Last Name *</label>
                  <input type="text" required value={form.lastName || ""} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Brown" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-gray-400 font-normal">(optional)</span></label>
                  <input type="email" value={form.email || ""} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Leave blank if none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assign Class</label>
                  <select value={form.classId || ""} onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="">Select class</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
            </>
          )}

          {activeSection === "classes" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class Name *</label>
                <input type="text" required value={form.name || ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Grade 10A" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Grade *</label>
                <input type="text" required value={form.grade || ""} onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="10" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Teacher</label>
                <select value={form.teacherId || ""} onChange={(e) => setForm((f) => ({ ...f, teacherId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">Select teacher</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
          )}

          {activeSection === "subjects" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject Name *</label>
                <input type="text" required value={form.name || ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Mathematics" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject Code *</label>
                <input type="text" required value={form.code || ""} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="MATH101" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Teacher</label>
                <select value={form.teacherId || ""} onChange={(e) => setForm((f) => ({ ...f, teacherId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">Select teacher</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
          )}

          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="drawer-actions flex justify-end space-x-3">
            <button type="button" onClick={() => setShowAddModal(false)} className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
            <button type="submit" disabled={formSaving} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50">{formSaving ? "Saving…" : "Save"}</button>
          </div>
        </form>
        </Drawer>
      )}

      {/* ── View Modal ── */}
      {showViewModal && selectedItem && (
        <Drawer title="Details" onClose={() => setShowViewModal(false)} size="md">
        <div className="space-y-4">
          <div className="flex items-center space-x-4 pb-4 border-b">
            <div className="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center">
              <span className="text-2xl font-bold text-indigo-600">
                {(selectedItem.name || selectedItem.firstName || selectedItem.code || "?").charAt(0)}
              </span>
            </div>
            <div>
              <h4 className="text-xl font-semibold text-gray-900">
                {selectedItem.name || `${selectedItem.firstName} ${selectedItem.lastName}` || selectedItem.code}
              </h4>
              {selectedItem.email && <p className="text-gray-500 text-sm">{selectedItem.email}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {Object.entries(selectedItem)
              .filter(([k]) => !["id", "profilePicture", "teacherId", "classId"].includes(k))
              .map(([k, v]) => (
                <div key={k}>
                  <label className="text-gray-500 capitalize">{k.replace(/([A-Z])/g, " $1")}</label>
                  <p className="text-gray-900 font-medium">{Array.isArray(v) ? (v as string[]).join(", ") || "—" : String(v)}</p>
                </div>
              ))}
          </div>
        </div>
        <div className="drawer-actions flex justify-end">
          <button onClick={() => setShowViewModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Close</button>
        </div>
        </Drawer>
      )}

      {/* ── Edit Modal ── */}
      {showEditModal && selectedItem && (
        <Drawer title={<>Edit {sectionNoun}</>} onClose={() => setShowEditModal(false)} size="md">
        <form className="space-y-4" onSubmit={submitEdit}>
          {activeSection === "teachers" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input type="text" required value={form.name || ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input type="email" required value={form.email || ""} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
            </div>
          )}

          {activeSection === "subjects" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject Name *</label>
                <input type="text" required value={form.name || ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject Code *</label>
                <input type="text" required value={form.code || ""} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Teacher</label>
                <select value={form.teacherId || ""} onChange={(e) => setForm((f) => ({ ...f, teacherId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">Unassigned</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
          )}

          {activeSection === "classes" && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class Name *</label>
                <input type="text" required value={form.name || ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Grade *</label>
                <input type="text" required value={form.grade || ""} onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Teacher</label>
                <select value={form.teacherId || ""} onChange={(e) => setForm((f) => ({ ...f, teacherId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="">Unassigned</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
          )}

          {activeSection === "students" && (
            <>
              <div className="flex items-center space-x-4">
                <div className="h-16 w-16 rounded-full bg-indigo-100 bg-cover bg-center flex items-center justify-center overflow-hidden"
                  style={editAvatar ? { backgroundImage: `url(${editAvatar})` } : undefined}>
                  {!editAvatar && <span className="text-xl font-bold text-indigo-600">{(form.firstName || "?").charAt(0)}</span>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Profile Picture</label>
                  <input type="file" accept="image/*" onChange={(e) => handleAvatarChange(e, setEditAvatar)} className="text-sm text-gray-600" />
                  {editAvatar && <button type="button" onClick={() => setEditAvatar("")} className="ml-2 text-xs text-red-600 hover:underline">Remove</button>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
                  <input type="text" required value={form.firstName || ""} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Last Name *</label>
                  <input type="text" required value={form.lastName || ""} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-gray-400 font-normal">(optional)</span></label>
                  <input type="email" value={form.email || ""} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="Leave blank if none" className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assign Class</label>
                  <select value={form.classId || ""} onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="">Unassigned</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
            </>
          )}

          {formError && <p className="text-sm text-red-600">{formError}</p>}
          <div className="drawer-actions flex justify-end space-x-3">
            <button type="button" onClick={() => setShowEditModal(false)} className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
            <button type="submit" disabled={formSaving} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50">{formSaving ? "Saving…" : "Save Changes"}</button>
          </div>
        </form>
        </Drawer>
      )}

      {/* ── My Profile Modal ── */}
      {showProfileModal && (
        <ProfileDrawer
          name={session?.user?.name ?? "Admin"}
          role="School admin"
          picture={myProfilePicture}
          onPictureChange={setMyProfilePicture}
          details={[{ label: "Current term", value: currentTerm }, { label: "Students", value: stats.totalStudents }]}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {showComposeModal && (
        <Drawer title="New message" onClose={() => setShowComposeModal(false)} size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Send to</label>
            <div className="flex gap-2">
              {(["PARENT", "TEACHER"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => { setComposeRole(r); setComposeTargetIds([]) }}
                  className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    composeRole === r ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {r === "PARENT" ? "Parent" : "Teacher"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">
                {composeRole === "PARENT" ? "Parents" : "Teachers"}
                {composeTargetIds.length > 0 && (
                  <span className="ml-1.5 text-xs font-normal text-gray-500">({composeTargetIds.length} selected)</span>
                )}
              </label>
              {composeCandidates.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllComposeTargets}
                  className="text-xs font-medium text-green-700 hover:underline"
                >
                  {composeTargetIds.length === composeCandidates.length ? "Clear all" : `Select all (${composeCandidates.length})`}
                </button>
              )}
            </div>
            {composeCandidates.length === 0 ? (
              <p className="text-sm text-gray-400">No {composeRole === "PARENT" ? "parents" : "teachers"} available.</p>
            ) : (
              <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                {composeCandidates.map((c) => {
                  const checked = composeTargetIds.includes(c.id)
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer ${checked ? "bg-green-50" : "hover:bg-gray-50"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleComposeTarget(c.id)}
                        className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                      />
                      <span className="text-gray-900">{c.name}{c.email ? ` (${c.email})` : ""}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
            <textarea
              value={composeText}
              onChange={(e) => setComposeText(e.target.value)}
              rows={4}
              placeholder="Write your message…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {composeError && <p className="text-sm text-red-600">{composeError}</p>}
        </div>
        <div className="drawer-actions flex justify-end gap-3">
          <button onClick={() => setShowComposeModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
          <button
            onClick={submitCompose}
            disabled={composeSending || composeTargetIds.length === 0 || !composeText.trim()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {composeSending ? "Sending…" : "Send"}
          </button>
        </div>
        </Drawer>
      )}

    </DashboardShell>
  )
}
