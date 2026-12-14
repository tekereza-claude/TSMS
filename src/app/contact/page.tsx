"use client"

import Link from "next/link"
import { useState } from "react"
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BellIcon,
  BuildingOffice2Icon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  EnvelopeIcon,
  InformationCircleIcon,
  KeyIcon,
  PaperAirplaneIcon,
  UserGroupIcon,
  UserIcon,
} from "@heroicons/react/24/outline"
import { apiFetch } from "@/lib/api"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { GlossyBubble } from "@/components/illustrations/Student"
import PageHero, { GlowRing } from "@/components/site/PageHero"
import SiteFooter from "@/components/site/SiteFooter"
import SiteNav from "@/components/site/SiteNav"
import { PAGE_BG } from "@/components/site/theme"

const SUPPORT_EMAIL = "support@tsms.com"

type Role = "" | "SCHOOL_ADMIN" | "TEACHER" | "PARENT" | "OTHER"
const EMPTY_FORM = { name: "", email: "", school: "", role: "" as Role, message: "" }

const input =
  "block w-full rounded-xl border-0 bg-slate-50 py-3 pl-11 pr-3 text-sm text-slate-900 ring-1 ring-slate-200 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
const fieldIcon = "pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
const label = "mb-1.5 block text-sm font-medium text-slate-700"

export default function Contact() {
  const { t } = useLanguage()
  const [form, setForm] = useState(EMPTY_FORM)
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState("")

  const update =
    (key: keyof typeof EMPTY_FORM) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("sending")
    setError("")
    try {
      const res = await apiFetch("/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, role: form.role || undefined, school: form.school || undefined }),
      })
      if (res.ok) {
        setStatus("sent")
        setForm(EMPTY_FORM)
        return
      }
      const body = await res.json().catch(() => ({}))
      setError(body.error || t.signInError)
    } catch {
      setError(t.signInError)
    }
    setStatus("idle")
  }

  const roles: { value: Role; label: string }[] = [
    { value: "SCHOOL_ADMIN", label: t.contactRoleSchoolAdmin },
    { value: "TEACHER", label: t.contactRoleTeacher },
    { value: "PARENT", label: t.contactRoleParent },
    { value: "OTHER", label: t.contactRoleOther },
  ]

  const quickLinks = [
    { href: "/auth/apply/school", label: t.applyAsSchool, icon: BuildingOffice2Icon },
    { href: "/auth/apply/parent", label: t.applyAsParent, icon: UserGroupIcon },
    { href: "/auth/forgot-password", label: t.forgotPasswordLink, icon: KeyIcon },
    { href: "/auth/signin", label: t.signIn, icon: ArrowRightIcon },
  ]

  return (
    <div className="landing min-h-screen overflow-x-clip" style={{ backgroundColor: PAGE_BG }}>
      <SiteNav />

      <PageHero
        eyebrow={t.contactEyebrow}
        title={t.contactTitle}
        highlight={t.contactTitleHighlight}
        subtitle={t.contactSubtitle}
        art={
          <GlowRing
            extras={
              <>
                <GlossyBubble icon={ChatBubbleLeftRightIcon} size="md" className="-left-[8%] top-[8%]" delay="0.8s" />
                <GlossyBubble icon={BellIcon} size="sm" className="-right-[6%] top-[22%]" delay="1.6s" tone="white" />
                <GlossyBubble icon={AcademicCapIcon} size="sm" className="-bottom-[2%] left-[16%]" delay="2.4s" />
              </>
            }
          >
            {/* A large envelope bubble in the middle of the ring */}
            <GlossyBubble icon={EnvelopeIcon} size="lg" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-[1.9]" delay="0s" />
          </GlowRing>
        }
      />

      <main className="relative z-10 mx-auto -mt-20 max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          {/* Form */}
          <section className="rounded-3xl bg-white p-6 shadow-xl shadow-blue-900/10 ring-1 ring-slate-100 sm:p-10">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.contactFormTitle}</h2>

            {status === "sent" ? (
              <div role="status" className="mt-8 rounded-2xl bg-emerald-50 p-8 text-center ring-1 ring-emerald-100">
                <CheckCircleIcon aria-hidden className="mx-auto h-12 w-12 text-emerald-500" />
                <h3 className="mt-4 text-lg font-bold text-slate-900">{t.contactSentTitle}</h3>
                <p className="mt-2 text-sm text-slate-600">{t.contactSentText}</p>
                <button
                  type="button"
                  onClick={() => setStatus("idle")}
                  className="mt-6 text-sm font-semibold text-blue-600 hover:text-blue-500"
                >
                  {t.contactSendAnother}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                {error && (
                  <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-100">
                    {error}{" "}
                    <span className="text-red-600/80">
                      {t.contactErrorFallback}{" "}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline">
                        {SUPPORT_EMAIL}
                      </a>
                      .
                    </span>
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="name" className={label}>{t.name}</label>
                    <div className="relative">
                      <UserIcon aria-hidden className={fieldIcon} />
                      <input id="name" required maxLength={100} autoComplete="name" placeholder={t.parentNamePlaceholder}
                        value={form.name} onChange={update("name")} className={input} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="email" className={label}>{t.email}</label>
                    <div className="relative">
                      <EnvelopeIcon aria-hidden className={fieldIcon} />
                      <input id="email" type="email" required autoComplete="email" placeholder={t.emailPlaceholder}
                        value={form.email} onChange={update("email")} className={input} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school" className={label}>{t.contactSchool}</label>
                    <div className="relative">
                      <BuildingOffice2Icon aria-hidden className={fieldIcon} />
                      <input id="school" maxLength={150} autoComplete="organization" placeholder={t.contactSchoolPlaceholder}
                        value={form.school} onChange={update("school")} className={input} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="role" className={label}>{t.contactRole}</label>
                    <div className="relative">
                      <UserGroupIcon aria-hidden className={fieldIcon} />
                      <select id="role" value={form.role} onChange={update("role")} className={`${input} appearance-none pr-10`}>
                        <option value="">—</option>
                        {roles.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>
                      <ChevronDownIcon aria-hidden className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="message" className={label}>{t.contactMessage}</label>
                  <textarea
                    id="message" required minLength={10} maxLength={5000} rows={9} placeholder={t.contactMessagePlaceholder}
                    value={form.message} onChange={update("message")}
                    className={`${input.replace("pl-11", "pl-4")} resize-y`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2f6bff] to-[#1446c0] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {status === "sending" ? t.contactSending : t.contactSend}
                  <PaperAirplaneIcon className="h-4 w-4" />
                </button>
              </form>
            )}
          </section>

          {/* Side cards */}
          <aside className="space-y-6">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0d2a78] to-[#1446c0] p-7 text-white shadow-xl shadow-blue-900/20">
              <div aria-hidden className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-cyan-400/40 blur-2xl" />
              <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <EnvelopeIcon className="h-6 w-6" />
              </span>
              <h3 className="relative mt-5 text-lg font-bold">{t.contactEmailTitle}</h3>
              <p className="relative mt-1 text-sm text-blue-100/80">{t.contactEmailText}</p>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#1446c0] transition hover:bg-cyan-50"
              >
                {SUPPORT_EMAIL}
                <ArrowRightIcon className="h-4 w-4" />
              </a>
            </div>

            <div className="rounded-3xl bg-amber-50 p-7 ring-1 ring-amber-100">
              <div className="flex items-center gap-3">
                <InformationCircleIcon aria-hidden className="h-6 w-6 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">{t.contactSchoolNoteTitle}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">{t.contactSchoolNoteText}</p>
            </div>

            <div className="rounded-3xl bg-white p-7 ring-1 ring-slate-200">
              <h3 className="text-base font-bold text-slate-900">{t.contactQuickTitle}</h3>
              <ul className="mt-4 space-y-2">
                {quickLinks.map(({ href, label: text, icon: QIcon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 transition group-hover:bg-white">
                        <QIcon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">{text}</span>
                      <ArrowRightIcon aria-hidden className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
