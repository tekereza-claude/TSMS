"use client"

import { apiFetch } from "@/lib/api"
import { useSession } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import { signOutToHome } from "@/lib/auth-client"
import { availableTerms } from "@/lib/terms"
import {
  AcademicCapIcon,
  ChartBarIcon,
  BookOpenIcon,
  UserCircleIcon,
  ChevronDownIcon,
  TrophyIcon,
  ClockIcon,
  CheckBadgeIcon,
  LightBulbIcon,
  StarIcon,
  ShieldExclamationIcon,
  BanknotesIcon,
  ChatBubbleLeftRightIcon,
  PrinterIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  BellIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline"
import DashboardShell, { DASH_BG, type QuickAction } from "@/components/dashboard/DashboardShell"
import { TablePagination, usePaged } from "@/components/dashboard/table"
import ProfileDrawer from "@/components/dashboard/ProfileDrawer"
import {
  BarChart, FullPageSpinner, IconDot, ListRow, LoadError, Panel, PanelLink, Ring,
  StatCard, StatGrid, WelcomeAction, WelcomeCard, panelClass,
} from "@/components/dashboard/ui"
import MessageThread, { type ThreadMessage } from "@/components/messaging/MessageThread"

// ─── Types ───────────────────────────────────────────────────────────────────

interface ConversationWithMessages {
  id: string
  otherLastReadAt?: string
  messages: ThreadMessage[]
}

interface Child {
  id: string
  firstName: string
  lastName: string
  class: string
  grade: string
  profilePicture?: string
}

interface Mark {
  subject: string
  subjectCode: string
  test: number       // continuous assessment, out of TEST_MAX
  exam: number       // final exam, out of EXAM_MAX
  score: number      // test + exam, out of maxScore
  maxScore: number
  term: string
  year: string
  teacher: string
}

interface DisciplineRecord {
  date: string
  type: "Merit" | "Demerit"
  category: string
  points: number     // positive for merit, negative for demerit
  note: string
  actionTaken?: string
  recordedBy: string
}

interface FeeItem {
  item: string
  amount: number
  term: string
}

interface FeeAccount {
  currency: string
  dueDate: string
  items: FeeItem[]
  paid: number
}

const TEST_MAX = 50
const EXAM_MAX = 50

// ─── API types & normalizers ────────────────────────────────────────────────

// Raw shapes returned by GET /parents/me on the TSMS API.
interface RawMark {
  test?: number
  exam?: number
  score: number
  maxScore: number
  term: string
  year: string | number
  subject?: { name?: string; code?: string } | null
  teacher?: { user?: { name?: string } | null } | null
}
interface RawDiscipline {
  date: string
  type: "MERIT" | "DEMERIT"
  category: string
  points: number
  note?: string | null
  actionTaken?: string | null
  recordedBy?: string
}
interface RawFee {
  currency?: string
  dueDate?: string | null
  items?: FeeItem[]
  paid?: number
}
interface RawChild {
  id: string
  firstName: string
  lastName: string
  email?: string
  class?: { name?: string; grade?: string } | null
  marks?: RawMark[]
  discipline?: RawDiscipline[]
  fee?: RawFee | null
  profilePicture?: string
}

async function fetchJson(url: string) {
  const res = await apiFetch(url)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

function normalizeChild(c: RawChild): Child {
  return {
    id: c.id,
    firstName: c.firstName,
    lastName: c.lastName,
    class: c.class?.name ?? "—",
    grade: c.class?.grade ?? "",
    profilePicture: c.profilePicture,
  }
}

function normalizeMark(m: RawMark): Mark {
  return {
    subject: m.subject?.name ?? "",
    subjectCode: m.subject?.code ?? "",
    test: m.test ?? 0,
    exam: m.exam ?? 0,
    score: m.score,
    maxScore: m.maxScore,
    term: m.term,
    year: String(m.year),
    teacher: m.teacher?.user?.name ?? "—",
  }
}

function normalizeDiscipline(d: RawDiscipline): DisciplineRecord {
  return {
    date: typeof d.date === "string" ? d.date.slice(0, 10) : String(d.date),
    type: d.type === "MERIT" ? "Merit" : "Demerit",
    category: d.category,
    points: d.points,
    note: d.note ?? "",
    actionTaken: d.actionTaken ?? undefined,
    recordedBy: d.recordedBy ?? "School",
  }
}

function normalizeFee(f?: RawFee | null): FeeAccount | undefined {
  if (!f) return undefined
  return {
    currency: f.currency ?? "RWF",
    dueDate: f.dueDate ?? "",
    items: (f.items ?? []).map((it) => ({ item: it.item, amount: it.amount, term: it.term })),
    paid: f.paid ?? 0,
  }
}

// ─── Career Engine ────────────────────────────────────────────────────────────

interface CareerCluster {
  id: string
  title: string
  emoji: string
  description: string
  careers: string[]
  subjects: string[]        // subjects that feed this cluster
  color: string             // tailwind bg color for card accent
  minScore: number          // minimum avg % to surface this cluster
}

// Career clusters are loaded from GET /api/careers. This is the raw API shape.
interface RawCluster {
  clusterId: string
  title: string
  emoji?: string
  description?: string
  careers?: string[]
  subjects?: string[]
  color?: string
  minScore?: number
}

function normalizeCluster(c: RawCluster): CareerCluster {
  return {
    id: c.clusterId,
    title: c.title,
    emoji: c.emoji ?? "",
    description: c.description ?? "",
    careers: c.careers ?? [],
    subjects: c.subjects ?? [],
    color: c.color ?? "border-gray-400 bg-gray-50",
    minScore: c.minScore ?? 60,
  }
}

interface CareerRecommendation {
  cluster: CareerCluster
  matchScore: number      // 0–100, how well subjects align
  topSubjects: string[]   // the matching subjects that drove this
}

// Subject names are freeform per school, so match case/whitespace-insensitively
// rather than requiring an exact string match against the reference data.
const normSubj = (s: string) => s.trim().toLowerCase()

function computeCareerRecommendations(marks: Mark[], clusters: CareerCluster[]): CareerRecommendation[] {
  if (marks.length === 0 || clusters.length === 0) return []

  // Build subject → average score map across all terms
  const subjectMap: Record<string, number[]> = {}
  for (const m of marks) {
    const key = normSubj(m.subject)
    if (!subjectMap[key]) subjectMap[key] = []
    subjectMap[key].push((m.score / m.maxScore) * 100)
  }
  const subjectAvg: Record<string, number> = {}
  for (const [subj, scores] of Object.entries(subjectMap)) {
    subjectAvg[subj] = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
  }

  const results: CareerRecommendation[] = []

  for (const cluster of clusters) {
    // Find which of this cluster's subjects the student actually has marks for
    const matched = cluster.subjects.filter((s) => subjectAvg[normSubj(s)] !== undefined)
    if (matched.length === 0) continue

    // Average score across matched subjects
    const clusterAvg = Math.round(
      matched.reduce((sum, s) => sum + subjectAvg[normSubj(s)], 0) / matched.length
    )

    if (clusterAvg < cluster.minScore) continue

    // Match score: weighted by how many cluster subjects are covered + performance
    const coverage = matched.length / cluster.subjects.length
    const matchScore = Math.round(clusterAvg * 0.7 + coverage * 100 * 0.3)

    results.push({
      cluster,
      matchScore,
      topSubjects: matched.sort((a, b) => subjectAvg[normSubj(b)] - subjectAvg[normSubj(a)]),
    })
  }

  // Sort by match score descending, return top 4
  return results.sort((a, b) => b.matchScore - a.matchScore).slice(0, 4)
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function gradeInfo(score: number, max: number) {
  const pct = (score / max) * 100
  if (pct >= 90) return { label: "A+", color: "text-emerald-700 bg-emerald-100", bar: "bg-emerald-500" }
  if (pct >= 80) return { label: "A", color: "text-green-700 bg-green-100", bar: "bg-green-500" }
  if (pct >= 70) return { label: "B", color: "text-indigo-700 bg-indigo-100", bar: "bg-indigo-500" }
  if (pct >= 60) return { label: "C", color: "text-yellow-700 bg-yellow-100", bar: "bg-yellow-500" }
  if (pct >= 50) return { label: "D", color: "text-orange-700 bg-orange-100", bar: "bg-orange-500" }
  return { label: "F", color: "text-red-700 bg-red-100", bar: "bg-red-500" }
}

function avg(marks: Mark[]) {
  if (!marks.length) return 0
  return Math.round(marks.reduce((a, m) => a + (m.score / m.maxScore) * 100, 0) / marks.length)
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ParentDashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [activeSection, setActiveSection] = useState("overview")
  const [selectedChild, setSelectedChild] = useState<Child | null>(null)
  const [selectedTerm, setSelectedTerm] = useState("Term 1")
  const [showChildDropdown, setShowChildDropdown] = useState(false)

  // Current term — set by the school admin; only terms up to it are available to view
  const [currentTerm, setCurrentTerm] = useState("Term 1")
  const openTerms = availableTerms(currentTerm)

  // "My Profile" — self-service avatar for the logged-in parent
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [myProfilePicture, setMyProfilePicture] = useState("")

  useEffect(() => {
    if (status !== "authenticated") return
    fetchJson("/users/me")
      .then((u) => setMyProfilePicture(u?.profilePicture || ""))
      .catch(() => {})
  }, [status])


  // Children + their marks/discipline/fees, loaded from /api/parents/me
  const [children, setChildren] = useState<Child[]>([])
  const [marksByChild, setMarksByChild] = useState<Record<string, Mark[]>>({})
  const [disciplineByChild, setDisciplineByChild] = useState<Record<string, DisciplineRecord[]>>({})
  const [feeByChild, setFeeByChild] = useState<Record<string, FeeAccount | undefined>>({})
  const [careerClusters, setCareerClusters] = useState<CareerCluster[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Messages to school (real, persisted via /api/conversations)
  const [conversation, setConversation] = useState<ConversationWithMessages | null>(null)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messageSending, setMessageSending] = useState(false)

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

  useEffect(() => {
    if (status === "loading") return
    if (!session) { router.push("/auth/signin"); return }
    if (session.user.role !== "PARENT") { router.push("/"); return }
  }, [session, status, router])

  // Load the parent's conversation with their school
  const loadConversation = useCallback(() => {
    setMessagesLoading(true)
    apiFetch("/conversations")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setConversation(data))
      .catch(() => { })
      .finally(() => setMessagesLoading(false))
  }, [])

  useEffect(() => {
    if (status !== "authenticated") return
    loadConversation()
  }, [status, loadConversation])

  useEffect(() => {
    if (status !== "authenticated") return
    apiFetch("/schools/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => setCurrentTerm(s?.currentTerm || "Term 1"))
      .catch(() => {})
  }, [status])

  const lastMessage = conversation?.messages[conversation.messages.length - 1]
  const messagesUnread = Boolean(
    lastMessage &&
    lastMessage.senderUserId !== session?.user.id &&
    (!conversation?.otherLastReadAt || new Date(conversation.otherLastReadAt) < new Date(lastMessage.createdAt))
  )

  useEffect(() => {
    if (activeSection !== "messages" || !conversation || !messagesUnread) return
    apiFetch(`/conversations/${conversation.id}/read`, { method: "PATCH" })
      .then(() => setConversation((prev) => (prev ? { ...prev, otherLastReadAt: new Date().toISOString() } : prev)))
      .catch(() => { })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, conversation?.id, messagesUnread])

  useEffect(() => {
    if (status !== "authenticated") return
    loadNotifications()
  }, [status, loadNotifications])

  // Load the parent's children + marks/discipline/fees
  useEffect(() => {
    if (status !== "authenticated" || session?.user.role !== "PARENT") return
    let cancelled = false
      ; (async () => {
        setDataLoading(true)
        setLoadError(null)
        try {
          const [me, clusters] = await Promise.all([
            fetchJson("/parents/me"),
            fetchJson("/careers").catch(() => []),
          ])
          if (cancelled) return
          setCareerClusters((clusters as RawCluster[]).map(normalizeCluster))
          const raw = (me?.students ?? []) as RawChild[]
          const marksMap: Record<string, Mark[]> = {}
          const discMap: Record<string, DisciplineRecord[]> = {}
          const feeMap: Record<string, FeeAccount | undefined> = {}
          raw.forEach((c) => {
            const id = c.id
            marksMap[id] = (c.marks ?? []).map(normalizeMark)
            discMap[id] = (c.discipline ?? []).map(normalizeDiscipline)
            feeMap[id] = normalizeFee(c.fee)
          })
          const kids = raw.map(normalizeChild)
          setChildren(kids)
          setMarksByChild(marksMap)
          setDisciplineByChild(discMap)
          setFeeByChild(feeMap)
          setSelectedChild((prev) => prev ?? kids[0] ?? null)
        } catch (e) {
          if (!cancelled) setLoadError(e instanceof Error ? e.message : "Failed to load your children's data")
        } finally {
          if (!cancelled) setDataLoading(false)
        }
      })()
    return () => { cancelled = true }
  }, [status, session?.user.role])

  async function sendMessageToSchool(text: string) {
    setMessageSending(true)
    try {
      const regarding = selectedChild ? `${selectedChild.firstName} ${selectedChild.lastName}` : undefined
      const url = conversation ? `/conversations/${conversation.id}/messages` : "/conversations"
      const res = await apiFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, regarding }),
      })
      if (!res.ok) return
      await loadConversation()
    } finally {
      setMessageSending(false)
    }
  }

  const childId = selectedChild?.id
  const allMarks = childId ? (marksByChild[childId] ?? []) : []
  const termMarks = allMarks.filter((m) => m.term === selectedTerm)
  const childAvg = avg(termMarks)
  const childGrade = gradeInfo(childAvg, 100)
  const selectedYear = termMarks[0]?.year ?? allMarks[0]?.year ?? ""

  // Career recommendations — based on all-term data
  const careerRecs = computeCareerRecommendations(allMarks, careerClusters)
  const MIN_MARKS_FOR_CAREER_INSIGHTS = 3
  const hasEnoughData = allMarks.length >= MIN_MARKS_FOR_CAREER_INSIGHTS

  // Best and weakest subject this term
  const sorted = [...termMarks].sort((a, b) => (b.score / b.maxScore) - (a.score / a.maxScore))
  const best = sorted[0]
  const weakest = sorted[sorted.length - 1]

  // Discipline & financial
  const disciplineRecords = childId ? (disciplineByChild[childId] ?? []) : []
  const discPage = usePaged(disciplineRecords)
  const merits = disciplineRecords.filter((d) => d.type === "Merit").reduce((a, d) => a + d.points, 0)
  const demerits = disciplineRecords.filter((d) => d.type === "Demerit").reduce((a, d) => a + Math.abs(d.points), 0)
  const conductScore = merits - demerits
  const conductLabel = conductScore >= 5 ? "Excellent" : conductScore >= 0 ? "Good" : "Needs Attention"
  const conductColor = conductScore >= 5 ? "text-green-700 bg-green-100" : conductScore >= 0 ? "text-indigo-700 bg-indigo-100" : "text-red-700 bg-red-100"

  const feeAccount = childId ? feeByChild[childId] : undefined
  const feeTotal = feeAccount ? feeAccount.items.reduce((a, f) => a + f.amount, 0) : 0
  const feeBalance = feeAccount ? feeTotal - feeAccount.paid : 0
  const feePaidPct = feeTotal > 0 ? Math.min(Math.round((feeAccount!.paid / feeTotal) * 100), 100) : 0
  const fmtMoney = (n: number) => `${feeAccount?.currency ?? ""} ${n.toLocaleString()}`

  const menuItems = [
    { id: "overview", label: "Overview", icon: Squares2X2Icon },
    { id: "report", label: "Report Card", icon: BookOpenIcon },
    { id: "discipline_financial", label: "Discipline & Financial", icon: ShieldExclamationIcon },
    { id: "messages", label: "Messages", icon: ChatBubbleLeftRightIcon, badge: messagesUnread ? 1 : 0 },
    { id: "careers", label: "Career Insights", icon: LightBulbIcon },
    { id: "notifications", label: "Notifications", icon: BellIcon, badge: unreadNotifCount },
  ] as const

  if (status !== "authenticated" || dataLoading) return <FullPageSpinner />

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6" style={{ background: DASH_BG }}>
        <LoadError message={loadError} onRetry={() => window.location.reload()} />
      </div>
    )
  }

  if (!selectedChild) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6" style={{ background: DASH_BG }}>
        <div className={`${panelClass} max-w-md p-10 text-center`}>
          <UserCircleIcon className="mx-auto mb-4 h-12 w-12 text-indigo-200" />
          <h2 className="mb-2 text-lg font-extrabold text-slate-900">No children linked yet</h2>
          <p className="mb-6 text-sm text-slate-500">
            Your account isn&apos;t linked to any students. Please ask your school administrator to link your child to your account.
          </p>
          <button onClick={() => signOutToHome()} className="rounded-full bg-slate-100 px-5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200">
            Log out
          </button>
        </div>
      </div>
    )
  }

  const childIndex = children.findIndex((c) => c.id === selectedChild.id)
  const childLabel = children.length > 1 ? `Child ${childIndex + 1}` : "My child"
  // Header search: quick actions, children and terms.
  const quickActions: QuickAction[] = [
    { id: "report", label: "Open the report card", group: "Quick actions", icon: BookOpenIcon, suggested: true, keywords: "marks results grades", run: () => setActiveSection("report") },
    { id: "print", label: "Print or download the report card", group: "Quick actions", icon: PrinterIcon, keywords: "pdf print save",
      run: () => { setActiveSection("report"); setTimeout(() => window.print(), 300) } },
    { id: "message", label: "Message the school", group: "Quick actions", icon: ChatBubbleLeftRightIcon, suggested: true, keywords: "contact teacher admin chat", run: () => setActiveSection("messages") },
    { id: "fees", label: "School fees and balance", group: "Quick actions", icon: BanknotesIcon, keywords: "payment money discipline", run: () => setActiveSection("discipline_financial") },
    { id: "careers", label: "Career insights", group: "Quick actions", icon: LightBulbIcon, keywords: "future jobs subjects", run: () => setActiveSection("careers") },
    ...children.filter((c) => c.id !== selectedChild.id).map((c) => ({
      id: `child-${c.id}`, label: `Switch to Child ${children.indexOf(c) + 1}`, group: "Children", icon: UserCircleIcon, hint: c.class,
      run: () => { setSelectedChild(c); setSelectedTerm("Term 1") },
    })),
    ...openTerms.filter((t) => t !== selectedTerm).map((t) => ({
      id: `term-${t}`, label: `Show ${t}`, group: "Terms", icon: ClockIcon, keywords: "term semester", run: () => setSelectedTerm(t),
    })),
  ]
  const sectionTitle = activeSection === "overview" ? "Dashboard" : menuItems.find((m) => m.id === activeSection)?.label ?? ""

  return (
    <DashboardShell
      role="Parent"
      nav={menuItems}
      active={activeSection}
      onNavigate={setActiveSection}
      title={sectionTitle}
      subtitle={activeSection === "report" ? `${selectedChild.firstName} ${selectedChild.lastName} · ${selectedChild.class}` : `${childLabel} · ${selectedChild.class}`}
      user={{ name: session?.user?.name ?? "Parent", picture: myProfilePicture }}
      onProfileClick={() => setShowProfileModal(true)}
      messages={{ unread: messagesUnread, onClick: () => setActiveSection("messages") }}
      notifications={{ count: unreadNotifCount, onClick: () => setActiveSection("notifications") }}
      actions={quickActions}
      topbarExtra={
        <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-900/5" role="group" aria-label="Term">
          {openTerms.map((t) => (
            <button key={t} type="button" onClick={() => setSelectedTerm(t)} aria-pressed={selectedTerm === t}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${selectedTerm === t ? "bg-indigo-600 text-white shadow" : "text-slate-600 hover:text-indigo-600"}`}>
              {t}
            </button>
          ))}
        </div>
      }
      sidebarExtra={
        /* Children are identified by number + class only; names are kept for the Report Card. */
        <div className="relative">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-100/80">Viewing</p>
          <button
            type="button"
            onClick={() => children.length > 1 && setShowChildDropdown(!showChildDropdown)}
            aria-expanded={children.length > 1 ? showChildDropdown : undefined}
            className="flex w-full items-center gap-3 rounded-2xl bg-white/10 px-3 py-2.5 text-left text-white ring-1 ring-white/15 transition hover:bg-white/15"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sm font-extrabold text-indigo-600">{childIndex + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{childLabel}</span>
              <span className="block truncate text-xs text-indigo-100/80">{selectedChild.class}</span>
            </span>
            {children.length > 1 && <ChevronDownIcon className={`h-4 w-4 transition-transform ${showChildDropdown ? "rotate-180" : ""}`} />}
          </button>
          {showChildDropdown && children.length > 1 && (
            <div className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl">
              {children.map((child, i) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => { setSelectedChild(child); setShowChildDropdown(false); setSelectedTerm("Term 1") }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-indigo-50 ${selectedChild.id === child.id ? "bg-indigo-50" : ""}`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-xs font-extrabold text-indigo-600">{i + 1}</span>
                  <span>
                    <span className="block text-sm font-bold text-slate-900">Child {i + 1}</span>
                    <span className="block text-xs text-slate-500">{child.class}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      }
    >
      {/* When printing, show only the report card */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #report-print, #report-print * { visibility: visible !important; }
          #report-print { position: absolute; left: 0; top: 0; width: 100%; padding: 16px; }
          .no-print { display: none !important; }
        }
      `}</style>

            {/* ── Overview ── */}
            {activeSection === "overview" && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="min-w-0 space-y-6">
                  <WelcomeCard
                    name={session?.user?.name ?? "Parent"}
                    action={<WelcomeAction onClick={() => setActiveSection("report")}>Open report card</WelcomeAction>}
                  >
                    {termMarks.length > 0
                      ? <>In {selectedTerm}, {children.length > 1 ? childLabel : "your child"} averaged <strong className="text-indigo-700">{childAvg}% ({childGrade.label})</strong> across {termMarks.length} {termMarks.length === 1 ? "subject" : "subjects"}.</>
                      : <>No approved marks for {selectedTerm} yet. You will get a notification as soon as the school publishes them.</>}
                  </WelcomeCard>

                  <StatGrid>
                    <StatCard label="Average score" value={termMarks.length ? `${childAvg}%` : "—"} icon={ChartBarIcon} tone="indigo" />
                    <StatCard label="Overall grade" value={termMarks.length ? childGrade.label : "—"} icon={CheckBadgeIcon} tone="sky" />
                    <StatCard label="Conduct" value={conductLabel} icon={ShieldExclamationIcon} tone={conductScore >= 0 ? "emerald" : "rose"} hint={`${conductScore >= 0 ? "+" : ""}${conductScore} points`} />
                    <StatCard label="Fee balance" value={feeAccount ? fmtMoney(feeBalance) : "—"} icon={BanknotesIcon} tone="amber" hint={feeAccount ? `${feePaidPct}% paid` : undefined} />
                  </StatGrid>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <Panel title={`Performance · ${selectedTerm}`}>
                      {termMarks.length > 0 && (
                        <div className="mb-5 flex items-end gap-3">
                          <p className="text-4xl font-extrabold tracking-tight text-slate-900">{childAvg}</p>
                          <p className="pb-1 text-xs leading-tight text-slate-500">average<br /><span className="font-bold text-slate-700">score</span></p>
                        </div>
                      )}
                      <BarChart data={termMarks.map((m) => ({ label: m.subject, value: Math.round((m.score / m.maxScore) * 100) }))} max={100} format={(v) => `${v}%`} empty={`No marks available for ${selectedTerm}.`} />
                    </Panel>
                    <Panel title="Highlights">
                      <div className="space-y-2.5">
                        <ListRow leading={<IconDot icon={TrophyIcon} tone="amber" />} title={best?.subject ?? "—"} sub="Best subject"
                          trailing={best && <span className="text-sm font-extrabold text-slate-900">{best.score}</span>} />
                        <ListRow leading={<IconDot icon={ClockIcon} tone="rose" />} title={weakest && weakest !== best ? weakest.subject : "—"} sub="Needs attention"
                          trailing={weakest && weakest !== best && <span className="text-sm font-extrabold text-slate-900">{weakest.score}</span>} />
                        <ListRow leading={<IconDot icon={ShieldExclamationIcon} tone="emerald" />} title={`+${merits} / −${demerits}`} sub="Discipline points"
                          trailing={<span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${conductColor}`}>{conductLabel}</span>} />
                      </div>
                      <button type="button" onClick={() => setActiveSection("careers")} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-50 py-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100">
                        <LightBulbIcon className="h-4 w-4" /> See career insights
                      </button>
                    </Panel>
                  </div>
                </div>

                <div className="space-y-6">
                  <Panel title="School fees" action={<PanelLink onClick={() => setActiveSection("discipline_financial")}>Details</PanelLink>}>
                    {feeAccount ? (
                      <div className="flex items-center gap-5">
                        <Ring value={feePaidPct} label="Paid" size={96} />
                        <div className="min-w-0 space-y-1 text-sm">
                          <p className="text-slate-500">Total <span className="font-bold text-slate-900">{fmtMoney(feeTotal)}</span></p>
                          <p className="text-slate-500">Paid <span className="font-bold text-emerald-600">{fmtMoney(feeAccount.paid)}</span></p>
                          <p className="text-slate-500">Balance <span className="font-bold text-rose-600">{fmtMoney(feeBalance)}</span></p>
                        </div>
                      </div>
                    ) : (
                      <p className="py-6 text-center text-sm text-slate-400">No fee account yet.</p>
                    )}
                  </Panel>

                  <Panel title="Notifications" action={<PanelLink onClick={() => setActiveSection("notifications")}>See all</PanelLink>}>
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

            {/* ── Report Card ── */}
            {activeSection === "report" && (
              <div className="space-y-6">
                {/* Print / download toolbar */}
                <div className="no-print flex justify-end">
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
                  >
                    <PrinterIcon className="h-5 w-5 mr-2" />
                    Print / Download PDF
                  </button>
                </div>

                {/* Printable report card */}
                <div id="report-print" className="space-y-6">
                  {/* Report card header */}
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6 border-t-4 border-indigo-600">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="h-16 w-16 rounded-full bg-indigo-100 bg-cover bg-center flex items-center justify-center overflow-hidden"
                          style={selectedChild.profilePicture ? { backgroundImage: `url(${selectedChild.profilePicture})` } : undefined}>
                          {!selectedChild.profilePicture && <span className="text-2xl font-bold text-indigo-600">{selectedChild.firstName.charAt(0)}</span>}
                        </div>
                        <div>
                          <h4 className="text-xl font-bold text-gray-900">{selectedChild.firstName} {selectedChild.lastName}</h4>
                          <p className="text-sm text-gray-500">{selectedChild.class} · {selectedTerm}{selectedYear ? ` · ${selectedYear}` : ""}</p>
                        </div>
                      </div>
                      {termMarks.length > 0 && (
                        <div className="text-right">
                          <p className="text-sm text-gray-500">Overall Average</p>
                          <p className="text-3xl font-bold text-gray-900">{childAvg}%</p>
                          <span className={`inline-block text-sm font-bold px-3 py-1 rounded-full mt-1 ${childGrade.color}`}>
                            Grade {childGrade.label}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Marks table */}
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                    <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                      <p className="text-sm font-semibold text-gray-700">Subject Results — {selectedTerm}</p>
                    </div>
                    {termMarks.length === 0 ? (
                      <div className="text-center py-16">
                        <AcademicCapIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500">No marks recorded for {selectedTerm} yet.</p>
                        <p className="text-sm text-gray-400 mt-1">Check back after your child&apos;s teacher uploads results.</p>
                      </div>
                    ) : (
                      <table className="dash-table min-w-full">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Code</th>
                            <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Test<span className="block font-normal normal-case text-gray-400">/{TEST_MAX}</span></th>
                            <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Exam<span className="block font-normal normal-case text-gray-400">/{EXAM_MAX}</span></th>
                            <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Total<span className="block font-normal normal-case text-gray-400">/100</span></th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">%</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Grade</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teacher</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {termMarks.map((m, i) => {
                            const pct = Math.round((m.score / m.maxScore) * 100)
                            const g = gradeInfo(m.score, m.maxScore)
                            return (
                              <tr key={i} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4 text-sm font-medium text-gray-900">{m.subject}</td>
                                <td className="px-4 py-4">
                                  <span className="text-xs font-mono bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{m.subjectCode}</span>
                                </td>
                                <td className="px-4 py-4 text-sm text-center text-gray-700">{m.test}</td>
                                <td className="px-4 py-4 text-sm text-center text-gray-700">{m.exam}</td>
                                <td className="px-4 py-4 text-sm text-center font-semibold text-gray-900">{m.score}</td>
                                <td className="px-4 py-4">
                                  <div className="flex items-center space-x-2">
                                    <div className="w-20 bg-gray-100 rounded-full h-2">
                                      <div className={`h-2 rounded-full ${g.bar}`} style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="text-sm text-gray-700">{pct}%</span>
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${g.color}`}>{g.label}</span>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-500">{m.teacher}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                        {/* Footer row */}
                        <tfoot>
                          <tr className="bg-gray-50 border-t-2 border-gray-200">
                            <td colSpan={4} className="px-6 py-3 text-sm font-semibold text-gray-700">Overall Average</td>
                            <td className="px-4 py-3 text-sm text-center font-bold text-gray-900">{childAvg}</td>
                            <td className="px-4 py-3 text-sm font-bold text-gray-900">{childAvg}%</td>
                            <td className="px-4 py-3">
                              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${childGrade.color}`}>{childGrade.label}</span>
                            </td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    )}
                  </div>

                  {/* Discipline summary on the report card */}
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6">
                    <h4 className="text-sm font-semibold text-gray-700 mb-4">Discipline & Conduct</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center rounded-lg bg-green-50 border border-green-100 p-4">
                        <p className="text-2xl font-bold text-green-700">+{merits}</p>
                        <p className="text-xs text-green-800 mt-1">Merit points</p>
                      </div>
                      <div className="text-center rounded-lg bg-red-50 border border-red-100 p-4">
                        <p className="text-2xl font-bold text-red-700">-{demerits}</p>
                        <p className="text-xs text-red-800 mt-1">Demerit points</p>
                      </div>
                      <div className="text-center rounded-lg bg-gray-50 border border-gray-100 p-4">
                        <p className="text-xl font-extrabold tracking-tight text-slate-900">{conductScore}</p>
                        <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full mt-1 ${conductColor}`}>{conductLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Remark */}
                  {termMarks.length > 0 && (
                    <div className={`rounded-lg p-4 border ${childAvg >= 70 ? "bg-green-50 border-green-200" : childAvg >= 50 ? "bg-yellow-50 border-yellow-200" : "bg-red-50 border-red-200"}`}>
                      <p className={`text-sm font-medium ${childAvg >= 70 ? "text-green-800" : childAvg >= 50 ? "text-yellow-800" : "text-red-800"}`}>
                        {childAvg >= 80
                          ? `Excellent performance! ${selectedChild.firstName} is doing very well this term.`
                          : childAvg >= 70
                            ? `Good performance. ${selectedChild.firstName} is on track — keep it up.`
                            : childAvg >= 50
                              ? `Average performance. ${selectedChild.firstName} may need extra support in some subjects.`
                              : `${selectedChild.firstName} is struggling this term. Consider reaching out to the class teacher.`}
                      </p>
                    </div>
                  )}
                </div>{/* /#report-print */}
              </div>
            )}

            {/* ── Discipline & Financial ── */}
            {activeSection === "discipline_financial" && (
              <div className="space-y-6">
                {/* Conduct summary cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6">
                    <div className="flex items-center">
                      <CheckCircleIcon className="h-8 w-8 text-green-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">Merit Points</p>
                        <p className="text-2xl font-semibold text-gray-900">+{merits}</p>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6">
                    <div className="flex items-center">
                      <ExclamationTriangleIcon className="h-8 w-8 text-red-500" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">Demerit Points</p>
                        <p className="text-2xl font-semibold text-gray-900">-{demerits}</p>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6">
                    <div className="flex items-center">
                      <ShieldExclamationIcon className="h-8 w-8 text-indigo-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">Conduct</p>
                        <div className="flex items-center space-x-2">
                          <p className="text-2xl font-semibold text-gray-900">{conductScore}</p>
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${conductColor}`}>{conductLabel}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Discipline records */}
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                    <p className="text-sm font-semibold text-gray-700">Disciplinary Record</p>
                  </div>
                  {disciplineRecords.length === 0 ? (
                    <div className="text-center py-12">
                      <ShieldExclamationIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">No disciplinary records found.</p>
                    </div>
                  ) : (
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Marks Taken</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Disciplinary Marks</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Action Taken</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {discPage.items.map((d, i) => (
                          <tr key={i} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">{d.date}</td>
                            <td className={`px-6 py-4 text-sm font-semibold ${d.points >= 0 ? "text-green-700" : "text-red-700"}`}>{d.points > 0 ? `+${d.points}` : d.points}</td>
                            <td className="px-6 py-4 text-sm font-medium text-gray-900">{d.category}</td>
                            <td className="px-6 py-4 text-sm text-gray-500">{d.actionTaken || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {disciplineRecords.length > discPage.pageSize && <TablePagination paged={discPage} noun="records" />}
                </div>

                {/* School fees structure */}
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-700">School Fees Structure</p>
                    <BanknotesIcon className="h-5 w-5 text-gray-400" />
                  </div>
                  {!feeAccount ? (
                    <div className="text-center py-12">
                      <BanknotesIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">No fee structure available.</p>
                    </div>
                  ) : (
                    <>
                      <table className="dash-table min-w-full">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50">
                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Term</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Estimated School Fees</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Paid Amount</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Remaining Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {(() => {
                            // Group fees by term and calculate per-term values
                            const trimesters = ["Term 1", "Term 2", "Term 3"];
                            let remainingPaid = feeAccount.paid;

                            return trimesters.map((term) => {
                              const estimated = feeAccount.items
                                .filter(it => it.term === term)
                                .reduce((sum, it) => sum + it.amount, 0);

                              const paidForTerm = Math.min(estimated, remainingPaid);
                              remainingPaid -= paidForTerm;
                              const remaining = estimated - paidForTerm;

                              return (
                                <tr key={term} className="hover:bg-gray-50 transition-colors">
                                  <td className="px-6 py-4 text-sm font-medium text-gray-900">{term.replace("Term", "Trimester")}</td>
                                  <td className="px-6 py-4 text-sm text-right text-gray-700">{fmtMoney(estimated)}</td>
                                  <td className="px-6 py-4 text-sm text-right text-green-700 font-medium">{fmtMoney(paidForTerm)}</td>
                                  <td className="px-6 py-4 text-sm text-right text-red-700 font-semibold">{fmtMoney(remaining)}</td>
                                </tr>
                              );
                            });
                          })()}
                        </tbody>
                        <tfoot>
                          <tr className="bg-gray-50 border-t-2 border-gray-200">
                            <td className="px-6 py-3 text-sm font-semibold text-gray-700">Total Account</td>
                            <td className="px-6 py-3 text-sm text-right font-bold text-gray-900">{fmtMoney(feeTotal)}</td>
                            <td className="px-6 py-3 text-sm text-right font-bold text-green-700">{fmtMoney(feeAccount.paid)}</td>
                            <td className="px-6 py-3 text-sm text-right font-bold text-red-700">{fmtMoney(feeBalance)}</td>
                          </tr>
                        </tfoot>
                      </table>

                      {/* Payment status progress bar */}
                      <div className="px-6 py-5 border-t border-gray-200">
                        <div className="w-full bg-gray-100 rounded-full h-3">
                          <div className={`h-3 rounded-full ${feeBalance <= 0 ? "bg-green-500" : "bg-indigo-500"}`} style={{ width: `${feePaidPct}%` }} />
                        </div>
                        <p className="text-xs text-gray-400 mt-2">Overall balance is {fmtMoney(feeBalance)}. Due by {feeAccount.dueDate || "the end of term"}.</p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ── Messages to School ── */}
            {activeSection === "messages" && (
              <div className="space-y-4">
                <p className="text-sm text-gray-500">
                  Talk with your child&apos;s school — share feedback, raise a concern, or ask a question.
                </p>
                {messagesLoading && !conversation ? (
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-12 text-center text-sm text-gray-400">Loading…</div>
                ) : (
                  <MessageThread
                    messages={conversation?.messages ?? []}
                    currentUserId={session!.user.id}
                    onSend={sendMessageToSchool}
                    sending={messageSending}
                    accent="rose"
                    placeholder="Write a message to the school…"
                    emptyLabel="You haven't messaged the school yet. Say hello!"
                  />
                )}
              </div>
            )}

            {/* ── Notifications ── */}
            {activeSection === "notifications" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <p className="text-sm text-gray-500">Updates about marks, replies and your account.</p>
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

            {/* ── Career Insights ── */}
            {activeSection === "careers" && (
              <div className="space-y-6">

                {/* Not enough data guard */}
                {!hasEnoughData ? (
                  <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-12 text-center">
                    <LightBulbIcon className="h-14 w-14 text-gray-300 mx-auto mb-4" />
                    <h4 className="text-lg font-semibold text-gray-700 mb-2">Not enough data yet</h4>
                    <p className="text-sm text-gray-500 max-w-md mx-auto">
                      {selectedChild?.firstName ?? "Your child"} has {allMarks.length} mark{allMarks.length === 1 ? "" : "s"} recorded so far —
                      career insights need at least {MIN_MARKS_FOR_CAREER_INSIGHTS} across one or more subjects before a pattern is reliable.
                      Check back after the teacher uploads more results.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Intro banner */}
                    <div className="bg-gradient-to-r from-indigo-600 to-indigo-500 rounded-xl p-6 text-white">
                      <div className="flex items-start space-x-4">
                        <LightBulbIcon className="h-10 w-10 flex-shrink-0 opacity-90" />
                        <div>
                          <h4 className="text-lg font-bold mb-1">Career Insights for Your Child</h4>
                          <p className="text-indigo-100 text-sm leading-relaxed">
                            Based on your child&apos;s academic performance across all subjects and terms,
                            here are career paths worth exploring together. These are suggestions to spark conversation —
                            not a prescription.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Subject strength summary */}
                    <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-6">
                      <h4 className="text-base font-semibold text-gray-900 mb-4">Subject Strengths (All Terms)</h4>
                      <div className="space-y-3">
                        {[...new Set(allMarks.map((m) => m.subject))]
                          .map((subj) => {
                            const subjectMarks = allMarks.filter((m) => m.subject === subj)
                            return { subj, a: avg(subjectMarks) }
                          })
                          .sort((x, y) => y.a - x.a)
                          .map(({ subj, a }) => {
                            const g = gradeInfo(a, 100)
                            return (
                              <div key={subj}>
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-sm font-medium text-gray-700">{subj}</span>
                                  <div className="flex items-center space-x-2">
                                    <span className="text-sm text-gray-600">{a}%</span>
                                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${g.color}`}>{g.label}</span>
                                  </div>
                                </div>
                                <div className="w-full bg-gray-100 rounded-full h-2">
                                  <div className={`h-2 rounded-full ${g.bar}`} style={{ width: `${a}%` }} />
                                </div>
                              </div>
                            )
                          })}
                      </div>
                    </div>

                    {/* Career recommendation cards */}
                    {careerRecs.length === 0 ? (
                      <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] p-8 text-center">
                        <p className="text-gray-500 text-sm">No strong career matches yet — {selectedChild?.firstName ?? "your child"}&apos;s current subject scores haven&apos;t crossed the threshold for any career path. Keep an eye on this as more terms and subjects are recorded.</p>
                      </div>
                    ) : (
                      <>
                        <h4 className="text-base font-semibold text-gray-700">Recommended Career Paths</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {careerRecs.map((rec, i) => (
                            <div
                              key={rec.cluster.id}
                              className={`rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] border-l-4 p-6 ${rec.cluster.color}`}
                            >
                              {/* Card header */}
                              <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center space-x-3">
                                  <span className="text-3xl">{rec.cluster.emoji}</span>
                                  <div>
                                    <div className="flex items-center space-x-2">
                                      {i === 0 && (
                                        <span className="inline-flex items-center text-xs font-semibold text-yellow-700 bg-yellow-100 px-2 py-0.5 rounded-full">
                                          <StarIcon className="h-3 w-3 mr-1" /> Top Match
                                        </span>
                                      )}
                                    </div>
                                    <h5 className="text-base font-bold text-gray-900 mt-0.5">{rec.cluster.title}</h5>
                                  </div>
                                </div>
                                {/* Match score ring */}
                                <div className="text-right flex-shrink-0">
                                  <p className="text-xl font-extrabold tracking-tight text-slate-900">{rec.matchScore}%</p>
                                  <p className="text-xs text-gray-500">match</p>
                                </div>
                              </div>

                              {/* Description */}
                              <p className="text-sm text-gray-600 mb-4">{rec.cluster.description}</p>

                              {/* Driven by subjects */}
                              <div className="mb-4">
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Driven by</p>
                                <div className="flex flex-wrap gap-1.5">
                                  {rec.topSubjects.map((s) => (
                                    <span key={s} className="text-xs bg-white border border-gray-200 text-gray-700 px-2 py-0.5 rounded-full shadow-sm">
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              {/* Career list */}
                              <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Possible careers</p>
                                <div className="flex flex-wrap gap-1.5">
                                  {rec.cluster.careers.map((c) => (
                                    <span key={c} className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Conversation starter */}
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
                          <div className="flex items-start space-x-3">
                            <span className="text-2xl">💬</span>
                            <div>
                              <h5 className="text-sm font-semibold text-amber-900 mb-1">Conversation starter</h5>
                              <p className="text-sm text-amber-800 leading-relaxed">
                                {careerRecs[0] && (
                                  <>
                                    Your child is showing real strength in{" "}
                                    <span className="font-semibold">{careerRecs[0].topSubjects.slice(0, 2).join(" and ")}</span>.
                                    That&apos;s a great foundation for a career in{" "}
                                    <span className="font-semibold">{careerRecs[0].cluster.title}</span>.
                                    Ask your child: <em>&ldquo;What do you find most interesting about {careerRecs[0].topSubjects[0]}? Could you see yourself doing that every day?&rdquo;</em>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Disclaimer */}
                        <p className="text-xs text-gray-400 text-center">
                          Career suggestions are based on academic performance patterns and are meant to guide conversation, not limit choices.
                          Every child&apos;s path is unique.
                        </p>
                      </>
                    )}
                  </>
                )}
              </div>
            )}


      {/* ── My Profile Modal ── */}
      {showProfileModal && (
        <ProfileDrawer
          name={session?.user?.name ?? "Parent"}
          role="Parent"
          picture={myProfilePicture}
          onPictureChange={setMyProfilePicture}
          details={[{ label: "Children", value: children.length }, { label: "Viewing", value: selectedChild.class }]}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </DashboardShell>
  )
}
