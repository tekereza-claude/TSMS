"use client"

import { apiFetch } from "@/lib/api"
import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { ArrowLeftIcon, LockClosedIcon } from "@heroicons/react/24/outline"
import AuthShell, { AuthAlert, authButton, authInput } from "@/components/auth/AuthShell"

function ResetPasswordForm() {
  const { t } = useLanguage()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const email = searchParams.get("email") ?? ""

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (password !== confirmPassword) {
      setError(t.passwordsDoNotMatch)
      return
    }

    setIsLoading(true)
    try {
      const res = await apiFetch("/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, password }),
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
          <LockClosedIcon className="h-7 w-7" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.resetPasswordTitle}</h2>
        <p className="mt-2 text-sm text-slate-500">{t.resetPasswordSubtitle}</p>
      </div>

      <div className="mt-8 space-y-5">
        {submitted ? (
          <>
            <AuthAlert kind="success">{t.passwordResetSuccessMessage}</AuthAlert>
            <div className="text-center">
              <Link href="/auth/signin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-500">
                <ArrowLeftIcon className="h-4 w-4" />
                {t.backToSignIn}
              </Link>
            </div>
          </>
        ) : !token || !email ? (
          <>
            <AuthAlert kind="error">{t.invalidResetLink}</AuthAlert>
            <div className="text-center">
              <Link href="/auth/forgot-password" className="text-sm font-semibold text-blue-600 hover:text-blue-500">
                {t.forgotPasswordTitle}
              </Link>
            </div>
          </>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && <AuthAlert kind="error">{error}</AuthAlert>}

            <div className="relative">
              <label htmlFor="new-password" className="sr-only">{t.newPasswordPlaceholder}</label>
              <LockClosedIcon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="new-password" type="password" autoComplete="new-password" required minLength={8}
                placeholder={t.newPasswordPlaceholder}
                value={password} onChange={(e) => setPassword(e.target.value)}
                className={authInput}
              />
            </div>
            <div className="relative">
              <label htmlFor="confirm-password" className="sr-only">{t.confirmPasswordPlaceholder}</label>
              <LockClosedIcon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="confirm-password" type="password" autoComplete="new-password" required minLength={8}
                placeholder={t.confirmPasswordPlaceholder}
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                className={authInput}
              />
            </div>

            <button type="submit" disabled={isLoading} className={authButton}>
              {isLoading ? t.submittingApplication : t.resetPasswordSubmit}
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

export default function ResetPassword() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  )
}
