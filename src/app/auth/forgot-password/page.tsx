"use client"

import { apiFetch } from "@/lib/api"
import { useState } from "react"
import Link from "next/link"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { ArrowLeftIcon, EnvelopeIcon } from "@heroicons/react/24/outline"
import AuthShell, { AuthAlert, authButton, authInput } from "@/components/auth/AuthShell"

export default function ForgotPassword() {
  const { t } = useLanguage()
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const res = await apiFetch("/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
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
    <AuthShell panelTitle={t.authResetPanelTitle} panelText={t.authResetPanelText}>
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
          <EnvelopeIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.forgotPasswordTitle}</h2>
        <p className="mt-2 text-sm text-slate-500">{t.forgotPasswordSubtitle}</p>
      </div>

      <div className="mt-8 space-y-5">
        {submitted ? (
          <>
            <AuthAlert kind="success">{t.resetLinkSentMessage}</AuthAlert>
            <div className="text-center">
              <Link href="/auth/signin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-500">
                <ArrowLeftIcon className="h-4 w-4" />
                {t.backToSignIn}
              </Link>
            </div>
          </>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && <AuthAlert kind="error">{error}</AuthAlert>}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.email}
              </label>
              <div className="relative">
                <EnvelopeIcon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  id="email" type="email" autoComplete="email" required placeholder={t.emailPlaceholder}
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  className={authInput}
                />
              </div>
            </div>

            <button type="submit" disabled={isLoading} className={authButton}>
              {isLoading ? t.submittingApplication : t.sendResetLink}
            </button>

            <div className="text-center">
              <Link href="/auth/signin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-500">
                <ArrowLeftIcon className="h-4 w-4" />
                {t.backToSignIn}
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  )
}
