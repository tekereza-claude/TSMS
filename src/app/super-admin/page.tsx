"use client"

import { apiFetch } from "@/lib/api"
import { useSession } from "@/lib/auth-context"
import { useRouter } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import {
  BuildingOfficeIcon,
  CurrencyDollarIcon,
  AcademicCapIcon,
  ChartBarIcon,
  CreditCardIcon,
  ArrowTrendingUpIcon,
  Squares2X2Icon,
  PlusIcon,
  ClockIcon,
} from "@heroicons/react/24/outline"
import DashboardShell, { Avatar, type QuickAction } from "@/components/dashboard/DashboardShell"
import ProfileDrawer from "@/components/dashboard/ProfileDrawer"
import { EmptyRow, FilterSelect, RowAction, RowActions, TablePagination, TableToolbar, usePaged } from "@/components/dashboard/table"
import Drawer from "@/components/dashboard/Drawer"
import {
  BarChart, FullPageSpinner, IconDot, ListRow, LoadError, Panel, PanelLink, Ring, Spinner,
  StatCard, StatGrid, WelcomeAction, WelcomeCard,
} from "@/components/dashboard/ui"

// ─── Types ─────────────────────────────────────────────────────────────────────

interface DashboardStats {
  totalSchools: number
  approvedSchools: number
  pendingSchools: number
  suspendedSchools: number
  totalStudents: number
  activeSubscriptions: number
  monthlyRevenue: number
  currency: string
}

interface SchoolRow {
  id: string
  name: string
  email: string
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED"
  createdAt: string
  plan: "FREE" | "PAID"
  students: number
}

interface RevenuePoint { label: string; revenue: number }
interface GrowthPoint { label: string; registering: number }

interface OverviewResponse {
  stats: DashboardStats
  schools: SchoolRow[]
  revenue: { "7days": RevenuePoint[]; "30days": RevenuePoint[]; year: RevenuePoint[] }
  growth: GrowthPoint[]
}

type RangeKey = "7days" | "30days" | "year"

const STATUS_BADGE: Record<SchoolRow["status"], string> = {
  APPROVED: "bg-emerald-100 text-emerald-800",
  PENDING: "bg-amber-100 text-amber-800",
  REJECTED: "bg-gray-200 text-gray-700",
  SUSPENDED: "bg-red-100 text-red-800",
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SuperAdminDashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [activeSection, setActiveSection] = useState("overview")
  const [revenueFilter, setRevenueFilter] = useState<RangeKey>("7days")

  const [data, setData] = useState<OverviewResponse | null>(null)
  const [dataLoading, setDataLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // School management
  const [showAddSchoolForm, setShowAddSchoolForm] = useState(false)
  const [selectedSchool, setSelectedSchool] = useState<SchoolRow | null>(null)
  const [showViewModal, setShowViewModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [addForm, setAddForm] = useState({ name: "", email: "", address: "", phone: "" })
  const [editForm, setEditForm] = useState({ name: "", email: "", address: "", phone: "", status: "PENDING" })
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [schoolSearch, setSchoolSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [planFilter, setPlanFilter] = useState("")
  const [showProfile, setShowProfile] = useState(false)
  const [myPicture, setMyPicture] = useState("")

  useEffect(() => {
    if (status === "loading") return
    if (!session) { router.push("/auth/signin"); return }
    if (session.user.role !== "SUPER_ADMIN") { router.push("/"); return }
  }, [session, status, router])

  const loadData = useCallback(async () => {
    setDataLoading(true)
    setLoadError(null)
    try {
      const res = await apiFetch("/admin/overview")
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Request failed (${res.status})`)
      }
      setData((await res.json()) as OverviewResponse)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load dashboard")
    } finally {
      setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    if (status === "authenticated" && session?.user.role === "SUPER_ADMIN") loadData()
  }, [status, session?.user.role, loadData])

  const stats = data?.stats
  const currency = stats?.currency ?? "USD"
  const fmtMoney = (n: number) => `${currency === "USD" ? "$" : currency + " "}${n.toLocaleString()}`

  const currentRevenueData = data?.revenue[revenueFilter] ?? []
  const totalRevenue = currentRevenueData.reduce((sum, item) => sum + item.revenue, 0)
  const averageRevenue = currentRevenueData.length ? totalRevenue / currentRevenueData.length : 0
  const growthData = data?.growth ?? []

  // ── School actions ──
  const submitAddSchool = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionBusy(true)
    setActionError(null)
    try {
      const res = await apiFetch("/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: addForm.name,
          email: addForm.email,
          address: addForm.address || undefined,
          phone: addForm.phone || undefined,
        }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || "Failed to register school")
      }
      setShowAddSchoolForm(false)
      setAddForm({ name: "", email: "", address: "", phone: "" })
      await loadData()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to register school")
    } finally {
      setActionBusy(false)
    }
  }

  const patchSchool = async (id: string, body: Record<string, unknown>) => {
    setActionBusy(true)
    setActionError(null)
    try {
      const res = await apiFetch(`/schools/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const resp = await res.json().catch(() => ({}))
        throw new Error(resp.error || "Update failed")
      }
      setShowEditModal(false)
      await loadData()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Update failed")
    } finally {
      setActionBusy(false)
    }
  }

  const changeStatus = (s: SchoolRow, status: SchoolRow["status"]) => patchSchool(s.id, { status })

  const openEditSchool = (s: SchoolRow) => {
    setSelectedSchool(s)
    setEditForm({ name: s.name, email: s.email, address: "", phone: "", status: s.status })
    setActionError(null)
    setShowEditModal(true)
  }

  const schools = data?.schools ?? []
  const pendingSchools = schools.filter((s) => s.status === "PENDING")
  const sq = schoolSearch.trim().toLowerCase()
  const filteredSchools = schools.filter((s) =>
    (!sq || s.name.toLowerCase().includes(sq) || s.email.toLowerCase().includes(sq)) &&
    (!statusFilter || s.status === statusFilter) &&
    (!planFilter || s.plan === planFilter))
  const schoolsPage = usePaged(filteredSchools)

  useEffect(() => {
    if (status !== "authenticated") return
    apiFetch("/users/me").then((r) => (r.ok ? r.json() : null)).then((u) => setMyPicture(u?.profilePicture || "")).catch(() => {})
  }, [status])

  // Header search: quick actions plus every school by name.
  const quickActions: QuickAction[] = [
    { id: "add-school", label: "Register a school", group: "Quick actions", icon: PlusIcon, suggested: true, keywords: "new add create",
      run: () => { setActiveSection("schools"); setActionError(null); setShowAddSchoolForm(true) } },
    { id: "review", label: "Review pending applications", group: "Quick actions", icon: ClockIcon, suggested: pendingSchools.length > 0,
      hint: `${pendingSchools.length} waiting`, keywords: "approve pending",
      run: () => { setActiveSection("schools"); setStatusFilter("PENDING") } },
    ...(["7days", "30days", "year"] as RangeKey[]).map((r) => ({
      id: `rev-${r}`, label: `Revenue: ${r === "7days" ? "last 7 days" : r === "30days" ? "last 30 days" : "this year"}`, group: "Quick actions",
      icon: CurrencyDollarIcon, keywords: "money payments income", run: () => { setActiveSection("revenue"); setRevenueFilter(r) },
    })),
    ...schools.map((sc) => ({
      id: `school-${sc.id}`, label: sc.name, group: "Schools", icon: BuildingOfficeIcon, hint: `${sc.status.toLowerCase()} · ${sc.email}`, keywords: sc.email,
      run: () => { setActiveSection("schools"); setSelectedSchool(sc); setShowViewModal(true) },
    })),
  ]

  const menuItems = [
    { id: "overview", label: "Overview", icon: Squares2X2Icon },
    { id: "schools", label: "Schools", icon: BuildingOfficeIcon, badge: pendingSchools.length },
    { id: "revenue", label: "Revenue", icon: CurrencyDollarIcon },
  ]
  const SECTION_TITLES: Record<string, string> = {
    overview: "Dashboard",
    schools: "School management",
    revenue: "Revenue analytics",
  }

  if (status !== "authenticated") return <FullPageSpinner />

  const RangeButtons = () => (
    <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-900/5">
      {(["7days", "30days", "year"] as RangeKey[]).map((r) => (
        <button key={r} onClick={() => setRevenueFilter(r)}
          className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${revenueFilter === r ? "bg-indigo-600 text-white shadow" : "text-slate-600 hover:text-indigo-600"}`}>
          {r === "7days" ? "7 Days" : r === "30days" ? "30 Days" : "Year"}
        </button>
      ))}
    </div>
  )

  const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)

  return (
    <DashboardShell
      role="Super admin"
      nav={menuItems}
      active={activeSection}
      onNavigate={setActiveSection}
      title={SECTION_TITLES[activeSection]}
      subtitle="Every school on the TSMS platform"
      user={{ name: session?.user?.name ?? "Admin", picture: myPicture }}
      onProfileClick={() => setShowProfile(true)}
      actions={quickActions}
    >
      {showProfile && (
        <ProfileDrawer
          name={session?.user?.name ?? "Admin"}
          role="Super admin"
          picture={myPicture}
          onPictureChange={setMyPicture}
          details={[{ label: "Schools", value: schools.length }, { label: "Pending", value: pendingSchools.length }]}
          onClose={() => setShowProfile(false)}
        />
      )}
            {dataLoading ? (
              <Spinner />
            ) : loadError ? (
              <LoadError message={loadError} onRetry={loadData} />
            ) : (
            <>

            {/* ── Overview ── */}
            {activeSection === "overview" && stats && (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="min-w-0 space-y-6">
                  <WelcomeCard
                    name={session?.user?.name ?? "Admin"}
                    action={pendingSchools.length > 0 ? <WelcomeAction onClick={() => setActiveSection("schools")}>Review applications</WelcomeAction> : undefined}
                  >
                    {pendingSchools.length > 0
                      ? <>You have <strong className="text-indigo-700">{pendingSchools.length} school {pendingSchools.length === 1 ? "application" : "applications"}</strong> waiting for approval.</>
                      : <>All school applications have been reviewed. Here is how the platform is doing.</>}
                  </WelcomeCard>

                  <StatGrid>
                    <StatCard label="Schools" value={stats.totalSchools.toLocaleString()} icon={BuildingOfficeIcon} tone="indigo" hint={`${stats.approvedSchools} approved`} />
                    <StatCard label="Students" value={stats.totalStudents.toLocaleString()} icon={AcademicCapIcon} tone="sky" />
                    <StatCard label="Active subscriptions" value={stats.activeSubscriptions.toLocaleString()} icon={CreditCardIcon} tone="violet" />
                    <StatCard label="Revenue this month" value={fmtMoney(stats.monthlyRevenue)} icon={CurrencyDollarIcon} tone="emerald" />
                  </StatGrid>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <Panel title="New schools this year">
                      <BarChart data={growthData.map((g) => ({ label: g.label, value: g.registering }))} empty="No schools registered this year." />
                    </Panel>
                    <Panel title="Platform health">
                      <div className="grid grid-cols-2 gap-y-6">
                        <Ring value={pct(stats.approvedSchools, stats.totalSchools)} label="Schools approved" />
                        <Ring value={pct(stats.activeSubscriptions, stats.totalSchools)} label="Active subscription" />
                        <Ring value={pct(schools.filter((s) => s.plan === "PAID").length, schools.length)} label="On a paid plan" />
                        <Ring value={pct(stats.suspendedSchools, stats.totalSchools)} label="Suspended" />
                      </div>
                    </Panel>
                  </div>
                </div>

                <div className="space-y-6">
                  <Panel title="Waiting for approval" action={<PanelLink onClick={() => setActiveSection("schools")}>See all</PanelLink>}>
                    {pendingSchools.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-400">Nothing waiting. Nice work!</p>
                    ) : (
                      <div className="space-y-2.5">
                        {pendingSchools.slice(0, 5).map((s) => (
                          <ListRow key={s.id}
                            leading={<Avatar name={s.name} className="h-10 w-10 text-xs" />}
                            title={s.name}
                            sub={`Applied ${String(s.createdAt).slice(0, 10)}`}
                            trailing={
                              <button disabled={actionBusy} onClick={() => changeStatus(s, "APPROVED")}
                                className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50">
                                Approve
                              </button>
                            } />
                        ))}
                      </div>
                    )}
                  </Panel>

                  <Panel title="Recently joined" action={<PanelLink onClick={() => setActiveSection("schools")}>See all</PanelLink>}>
                    <div className="space-y-2.5">
                      {[...schools].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 4).map((s) => (
                        <ListRow key={s.id}
                          leading={<IconDot icon={BuildingOfficeIcon} tone={s.status === "APPROVED" ? "indigo" : s.status === "PENDING" ? "amber" : "rose"} />}
                          title={s.name}
                          sub={`${s.students.toLocaleString()} students · ${s.plan === "PAID" ? "Paid" : "Free"} plan`}
                          trailing={<span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[s.status]}`}>{s.status}</span>} />
                      ))}
                      {schools.length === 0 && <p className="py-6 text-center text-sm text-slate-400">No schools yet.</p>}
                    </div>
                  </Panel>
                </div>
              </div>
            )}

            {/* ── Revenue Analytics ── */}
            {activeSection === "revenue" && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <RangeButtons />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <StatCard label="Total revenue" value={fmtMoney(totalRevenue)} icon={CurrencyDollarIcon} tone="emerald" />
                  <StatCard label={`Average per ${revenueFilter === "7days" ? "day" : revenueFilter === "30days" ? "week" : "month"}`} value={fmtMoney(Math.round(averageRevenue))} icon={ChartBarIcon} tone="indigo" />
                  <StatCard label="Active subscriptions" value={stats?.activeSubscriptions ?? 0} icon={ArrowTrendingUpIcon} tone="violet" />
                </div>

                <Panel title={`Revenue — ${revenueFilter === "7days" ? "last 7 days" : revenueFilter === "30days" ? "last 30 days" : "this year"}`}>
                  <BarChart data={currentRevenueData.map((r) => ({ label: r.label, value: r.revenue }))} format={fmtMoney} height={220} empty="No revenue recorded for this period." />
                </Panel>

                {/* Revenue Details Table */}
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <h4 className="text-lg font-medium text-gray-900">Revenue Details</h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            {revenueFilter === "7days" ? "Day" : revenueFilter === "30days" ? "Week" : "Month"}
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Revenue</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Change</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {currentRevenueData.map((item, index) => {
                          const previousRevenue = index > 0 ? currentRevenueData[index - 1].revenue : item.revenue
                          const change = previousRevenue ? ((item.revenue - previousRevenue) / previousRevenue) * 100 : 0
                          return (
                            <tr key={index} className="hover:bg-gray-50">
                              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{item.label}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{fmtMoney(item.revenue)}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm">
                                <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${change > 0 ? "bg-green-100 text-green-800" : change < 0 ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-800"}`}>
                                  {change > 0 ? "+" : ""}{change.toFixed(1)}%
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${item.revenue >= averageRevenue ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                                  {item.revenue >= averageRevenue ? "Above Average" : "Below Average"}
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                        {currentRevenueData.length === 0 && (
                          <tr><td colSpan={4} className="px-6 py-8 text-center text-sm text-gray-400">No revenue recorded for this period.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ── School Management ── */}
            {activeSection === "schools" && (
              <div className="space-y-6">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <p className="text-sm text-slate-500">Approve, edit and suspend schools.</p>
                  <button onClick={() => { setShowAddSchoolForm(true); setActionError(null) }}
                    className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Add New School
                  </button>
                </div>

                {actionError && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">{actionError}</div>
                )}

                {/* Add School */}
                {showAddSchoolForm && (
                  <Drawer title="Register a school" subtitle="The school starts as pending until you approve it." onClose={() => setShowAddSchoolForm(false)}>
                    <form id="add-school" className="space-y-5" onSubmit={submitAddSchool}>
                      <div>
                        <label htmlFor="as-name" className="mb-1.5 block">School name <span className="text-rose-500">*</span></label>
                        <input id="as-name" type="text" required value={addForm.name} onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3.5 py-2.5" placeholder="e.g. Green Hills Academy" />
                      </div>
                      <div>
                        <label htmlFor="as-email" className="mb-1.5 block">School email <span className="text-rose-500">*</span></label>
                        <input id="as-email" type="email" required value={addForm.email} onChange={(e) => setAddForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3.5 py-2.5" placeholder="office@school.rw" />
                      </div>
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="as-phone" className="mb-1.5 block">Phone</label>
                          <input id="as-phone" type="tel" value={addForm.phone} onChange={(e) => setAddForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3.5 py-2.5" placeholder="+250 7…" />
                        </div>
                        <div>
                          <label htmlFor="as-address" className="mb-1.5 block">Address</label>
                          <input id="as-address" type="text" value={addForm.address} onChange={(e) => setAddForm((f) => ({ ...f, address: e.target.value }))} className="w-full px-3.5 py-2.5" placeholder="District, Sector" />
                        </div>
                      </div>
                      {actionError && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{actionError}</p>}
                      <div className="drawer-actions flex justify-end gap-3">
                        <button type="button" onClick={() => setShowAddSchoolForm(false)} className="rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-200">Cancel</button>
                        <button type="submit" disabled={actionBusy} className="rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/30 hover:bg-indigo-700 disabled:opacity-50">{actionBusy ? "Saving…" : "Register school"}</button>
                      </div>
                    </form>
                  </Drawer>
                )}

                {/* Schools Table */}
                <div className="rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04] overflow-hidden">
                  <TableToolbar
                    title="All schools"
                    count={schools.length}
                    search={schoolSearch}
                    onSearch={setSchoolSearch}
                    placeholder="Search by name or email…"
                    filters={<>
                      <FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter}
                        options={["PENDING", "APPROVED", "SUSPENDED", "REJECTED"].map((v) => ({ value: v, label: v.charAt(0) + v.slice(1).toLowerCase() }))} />
                      <FilterSelect label="Plan" value={planFilter} onChange={setPlanFilter}
                        options={[{ value: "FREE", label: "Free" }, { value: "PAID", label: "Paid" }]} />
                    </>}
                    onClear={schoolSearch || statusFilter || planFilter ? () => { setSchoolSearch(""); setStatusFilter(""); setPlanFilter("") } : undefined}
                  />
                  <div className="overflow-x-auto">
                    <table className="dash-table min-w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50/50">
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">School</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Students</th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Plan</th>
                          <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {schoolsPage.items.map((school) => (
                          <tr key={school.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center">
                                <Avatar name={school.name} className="h-10 w-10 text-xs" />
                                <div className="ml-4">
                                  <div className="text-sm font-medium text-gray-900">{school.name}</div>
                                  <div className="text-sm text-gray-500">{school.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[school.status]}`}>{school.status}</span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900 font-medium">{school.students.toLocaleString()}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${school.plan === "PAID" ? "bg-purple-100 text-purple-800" : "bg-gray-100 text-gray-800"}`}>{school.plan}</span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <RowActions>
                                <RowAction kind="view" onClick={() => { setSelectedSchool(school); setShowViewModal(true) }} />
                                <RowAction kind="edit" onClick={() => openEditSchool(school)} />
                                {school.status === "PENDING" && (
                                  <>
                                    <RowAction kind="approve" onClick={() => changeStatus(school, "APPROVED")} disabled={actionBusy} />
                                    <RowAction kind="reject" onClick={() => changeStatus(school, "REJECTED")} disabled={actionBusy} />
                                  </>
                                )}
                                {school.status === "APPROVED" && (
                                  <RowAction kind="suspend" onClick={() => changeStatus(school, "SUSPENDED")} disabled={actionBusy} />
                                )}
                                {(school.status === "SUSPENDED" || school.status === "REJECTED") && (
                                  <RowAction kind="reactivate" onClick={() => changeStatus(school, "APPROVED")} disabled={actionBusy} />
                                )}
                              </RowActions>
                            </td>
                          </tr>
                        ))}
                        {filteredSchools.length === 0 && (
                          <EmptyRow colSpan={5}>{schools.length === 0 ? "No schools registered yet." : "No schools match these filters."}</EmptyRow>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination paged={schoolsPage} noun="schools" />
                </div>

                {/* View School Modal */}
                {showViewModal && selectedSchool && (
                  <Drawer title="School Details" onClose={() => setShowViewModal(false)} size="md">
                  <div className="space-y-4">
                    <div className="flex items-center space-x-4 pb-4 border-b">
                      <div className="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center">
                        <span className="text-2xl font-bold text-indigo-600">{selectedSchool.name.charAt(0)}</span>
                      </div>
                      <div>
                        <h4 className="text-xl font-semibold text-gray-900">{selectedSchool.name}</h4>
                        <p className="text-gray-600">{selectedSchool.email}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-500">Status</label>
                        <p className="mt-1"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${STATUS_BADGE[selectedSchool.status]}`}>{selectedSchool.status}</span></p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500">Students</label>
                        <p className="mt-1 text-sm text-gray-900">{selectedSchool.students.toLocaleString()}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500">Subscription Plan</label>
                        <p className="mt-1"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${selectedSchool.plan === "PAID" ? "bg-purple-100 text-purple-800" : "bg-gray-100 text-gray-800"}`}>{selectedSchool.plan}</span></p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-500">Registered</label>
                        <p className="mt-1 text-sm text-gray-900">{String(selectedSchool.createdAt).slice(0, 10)}</p>
                      </div>
                    </div>
                  </div>
                  <div className="drawer-actions flex justify-end">
                    <button onClick={() => setShowViewModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Close</button>
                  </div>
                  </Drawer>
                )}

                {/* Edit School Modal */}
                {showEditModal && selectedSchool && (
                  <Drawer title="Edit School" onClose={() => setShowEditModal(false)} size="lg">
                  <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); patchSchool(selectedSchool.id, { name: editForm.name, email: editForm.email, address: editForm.address || undefined, phone: editForm.phone || undefined, status: editForm.status }) }}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                        <input type="text" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                        <input type="email" value={editForm.email} onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                        <select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                          <option value="APPROVED">Approved</option>
                          <option value="PENDING">Pending</option>
                          <option value="SUSPENDED">Suspended</option>
                          <option value="REJECTED">Rejected</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                        <input type="tel" value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} placeholder="Leave blank to keep" className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                        <input type="text" value={editForm.address} onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))} placeholder="Leave blank to keep" className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                      </div>
                    </div>
                    {actionError && <p className="text-sm text-red-600">{actionError}</p>}
                    <div className="drawer-actions flex justify-end space-x-3">
                      <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
                      <button type="submit" disabled={actionBusy} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50">{actionBusy ? "Saving…" : "Save Changes"}</button>
                    </div>
                  </form>
                  </Drawer>
                )}
              </div>
            )}

            </>
            )}
    </DashboardShell>
  )
}
