"use client"

import { apiFetch } from "@/lib/api"
import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import {
  AcademicCapIcon,
  ArrowLeftIcon,
  ChevronDownIcon,
  EnvelopeIcon,
  LockClosedIcon,
  PhoneIcon,
  UserGroupIcon,
  UserIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline"
import AuthShell, { AuthAlert, AuthField, AuthSection, authButton, authInput } from "@/components/auth/AuthShell"

interface SchoolOption {
  id: string
  name: string
}

interface StudentOption {
  id: string
  firstName: string
  lastName: string
  class?: { name?: string; grade?: string } | null
}

export default function ApplyParent() {
  const { t } = useLanguage()
  const [schools, setSchools] = useState<SchoolOption[]>([])
  const [form, setForm] = useState({
    schoolId: "",
    parentName: "",
    parentEmail: "",
    parentPassword: "",
    parentPhone: "",
  })
  const [students, setStudents] = useState<StudentOption[]>([])
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)

  // Toast — pops up when a selected school turns out to have no unlinked students
  const [toast, setToast] = useState<string | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showToast = (message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast(message)
    toastTimerRef.current = setTimeout(() => setToast(null), 5000)
  }

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current) }, [])

  useEffect(() => {
    apiFetch("/schools/public")
      .then((res) => res.json())
      .then((data: SchoolOption[]) => setSchools(data))
      .catch(() => setSchools([]))
  }, [])

  useEffect(() => {
    setSelectedStudentIds([])
    setToast(null)
    if (!form.schoolId) {
      setStudents([])
      return
    }
    setStudentsLoading(true)
    apiFetch(`/students/public?schoolId=${form.schoolId}`)
      .then((res) => res.json())
      .then((data: StudentOption[]) => {
        const list = Array.isArray(data) ? data : []
        setStudents(list)
        if (list.length === 0) showToast(t.noStudentsAvailable)
      })
      .catch(() => setStudents([]))
      .finally(() => setStudentsLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.schoolId])

  const update = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const toggleStudent = (id: string) =>
    setSelectedStudentIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const res = await apiFetch("/auth/apply/parent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, studentIds: selectedStudentIds }),
      })
      const body = await res.json()
      if (!res.ok) {
        setError(body.error || t.signInError)
      } else {
        setSubmitted(true)
      }
    } catch {
      setError(t.signInError)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell panelTitle={t.applyPanelTitle} panelText={t.applyPanelText}>
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
          <UserGroupIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.applyParentTitle}</h2>
        <p className="mt-2 text-sm text-slate-500">{t.applyParentSubtitle}</p>
      </div>

      <div className="mt-8 space-y-6">
        {submitted ? (
          <>
            <AuthAlert kind="success">{t.parentApplicationSubmitted}</AuthAlert>
            <BackToSignIn label={t.backToSignIn} />
          </>
        ) : (
          <form className="space-y-8" onSubmit={handleSubmit}>
            {error && <AuthAlert kind="error">{error}</AuthAlert>}

            <AuthSection step={1} title={t.applyParentDetails}>
              <div>
                <label htmlFor="schoolId" className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t.schoolName}
                </label>
                <div className="relative">
                  <AcademicCapIcon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <select
                    id="schoolId" required value={form.schoolId} onChange={update("schoolId")}
                    className={`${authInput} appearance-none pr-10`}
                  >
                    <option value="">{t.selectSchoolPlaceholder}</option>
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <ChevronDownIcon aria-hidden className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
              <AuthField
                id="parentName" label={t.name} icon={UserIcon} type="text" required autoComplete="name"
                placeholder={t.parentNamePlaceholder} value={form.parentName} onChange={update("parentName")}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <AuthField
                  id="parentEmail" label={t.email} icon={EnvelopeIcon} type="email" required autoComplete="email"
                  placeholder={t.emailPlaceholder} value={form.parentEmail} onChange={update("parentEmail")}
                />
                <AuthField
                  id="parentPhone" label={t.phone} icon={PhoneIcon} type="tel" required autoComplete="tel"
                  placeholder={t.parentPhonePlaceholder} value={form.parentPhone} onChange={update("parentPhone")}
                />
              </div>
              <AuthField
                id="parentPassword" label={t.password} icon={LockClosedIcon} type="password" required minLength={8} autoComplete="new-password"
                placeholder={t.passwordPlaceholder} value={form.parentPassword} onChange={update("parentPassword")}
              />
            </AuthSection>

            <AuthSection step={2} title={t.selectChildrenLabel}>
              {!form.schoolId ? (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500 ring-1 ring-slate-100">{t.selectSchoolFirstHint}</p>
              ) : studentsLoading ? (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500 ring-1 ring-slate-100">{t.loadingStudents}</p>
              ) : students.length === 0 ? (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-100">{t.noStudentsAvailable}</p>
              ) : (
                <>
                  <div className="-m-1 max-h-64 space-y-2 overflow-y-auto p-1">
                    {students.map((s) => {
                      const checked = selectedStudentIds.includes(s.id)
                      return (
                        <label
                          key={s.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-sm ring-1 transition ${
                            checked ? "bg-blue-50 ring-blue-300" : "ring-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStudent(s.id)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-xs font-bold text-white">
                            {s.firstName.charAt(0)}{s.lastName.charAt(0)}
                          </span>
                          <span className="flex-1 font-medium text-slate-900">{s.firstName} {s.lastName}</span>
                          {s.class?.name && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{s.class.name}</span>}
                        </label>
                      )
                    })}
                  </div>
                  <p className="text-xs text-slate-500" aria-live="polite">
                    {selectedStudentIds.length} {t.applyChildrenSelected}
                  </p>
                </>
              )}
            </AuthSection>

            <button type="submit" disabled={isLoading} className={authButton}>
              {isLoading ? t.submittingApplication : t.submitApplication}
            </button>

            <BackToSignIn label={t.backToSignIn} />
          </form>
        )}
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-start gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="flex-shrink-0 text-slate-300 hover:text-white"
            aria-label={t.close}
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </AuthShell>
  )
}

function BackToSignIn({ label }: { label: string }) {
  return (
    <div className="text-center">
      <Link href="/auth/signin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-500">
        <ArrowLeftIcon className="h-4 w-4" />
        {label}
      </Link>
    </div>
  )
}
