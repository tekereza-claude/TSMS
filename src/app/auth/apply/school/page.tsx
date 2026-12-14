"use client"

import { apiFetch } from "@/lib/api"
import { useState } from "react"
import Link from "next/link"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import {
  ArrowLeftIcon,
  BuildingOffice2Icon,
  EnvelopeIcon,
  LockClosedIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from "@heroicons/react/24/outline"
import AuthShell, { AuthAlert, AuthField, AuthSection, authButton } from "@/components/auth/AuthShell"

export default function ApplySchool() {
  const { t } = useLanguage()
  const [form, setForm] = useState({
    schoolName: "",
    schoolEmail: "",
    schoolAddress: "",
    schoolPhone: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const update = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const res = await apiFetch("/auth/apply/school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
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
          <BuildingOffice2Icon className="h-7 w-7" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.applySchoolTitle}</h2>
        <p className="mt-2 text-sm text-slate-500">{t.applySchoolSubtitle}</p>
      </div>

      <div className="mt-8 space-y-6">
        {submitted ? (
          <>
            <AuthAlert kind="success">{t.schoolApplicationSubmitted}</AuthAlert>
            <BackToSignIn label={t.backToSignIn} />
          </>
        ) : (
          <form className="space-y-8" onSubmit={handleSubmit}>
            {error && <AuthAlert kind="error">{error}</AuthAlert>}

            <AuthSection step={1} title={t.applySchoolDetails}>
              <AuthField
                id="schoolName" label={t.schoolName} icon={BuildingOffice2Icon} type="text" required
                placeholder={t.schoolNamePlaceholder} value={form.schoolName} onChange={update("schoolName")}
              />
              <AuthField
                id="schoolEmail" label={t.schoolEmail} icon={EnvelopeIcon} type="email" required autoComplete="email"
                placeholder={t.emailPlaceholder} value={form.schoolEmail} onChange={update("schoolEmail")}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <AuthField
                  id="schoolAddress" label={t.schoolAddressPlaceholder} icon={MapPinIcon} type="text" autoComplete="street-address"
                  value={form.schoolAddress} onChange={update("schoolAddress")}
                />
                <AuthField
                  id="schoolPhone" label={t.schoolPhonePlaceholder} icon={PhoneIcon} type="tel" autoComplete="tel"
                  value={form.schoolPhone} onChange={update("schoolPhone")}
                />
              </div>
            </AuthSection>

            <AuthSection step={2} title={t.applyAdminDetails}>
              <AuthField
                id="adminName" label={t.name} icon={UserIcon} type="text" required autoComplete="name"
                placeholder={t.adminNamePlaceholder} value={form.adminName} onChange={update("adminName")}
              />
              <AuthField
                id="adminEmail" label={t.email} icon={EnvelopeIcon} type="email" required autoComplete="email"
                placeholder={t.emailPlaceholder} value={form.adminEmail} onChange={update("adminEmail")}
              />
              <AuthField
                id="adminPassword" label={t.password} icon={LockClosedIcon} type="password" required minLength={8} autoComplete="new-password"
                placeholder={t.passwordPlaceholder} value={form.adminPassword} onChange={update("adminPassword")}
              />
            </AuthSection>

            <button type="submit" disabled={isLoading} className={authButton}>
              {isLoading ? t.submittingApplication : t.submitApplication}
            </button>

            <BackToSignIn label={t.backToSignIn} />
          </form>
        )}
      </div>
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
