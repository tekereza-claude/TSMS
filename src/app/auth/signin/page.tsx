"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BuildingOffice2Icon,
  EnvelopeIcon,
  EyeIcon,
  EyeSlashIcon,
  LockClosedIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline"
import { login, loginWithGoogle, LoginError, homeForRole, type AuthUser } from "@/lib/api"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import AuthShell, { AuthAlert, authButton, authInput } from "@/components/auth/AuthShell"
import GoogleSignInButton from "@/components/auth/GoogleSignInButton"

type Tab = "signin" | "signup"

export default function SignIn() {
  const { t } = useLanguage()
  const router = useRouter()
  const [tab, setTab] = useState<Tab>("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  // Shared by both sign-in methods: run it, then go to the user's dashboard.
  const signInWith = async (attempt: () => Promise<AuthUser>) => {
    setIsLoading(true)
    setError("")
    try {
      const user = await attempt()
      router.push(homeForRole[user.role] ?? "/")
    } catch (err) {
      if (err instanceof LoginError) {
        // Wrong password gets our own wording; anything else (pending approval,
        // no account for that Google email, ...) shows the API's message.
        setError(err.status === 401 && err.message === "Invalid email or password" ? t.invalidCredentials : err.message)
      } else {
        setError(t.signInError)
      }
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    signInWith(() => login(email, password))
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "signin", label: t.signIn },
    { id: "signup", label: t.authSignUpTab },
  ]

  return (
    <AuthShell panelTitle={t.authWelcomeBack} panelText={t.authPanelText}>
      <div className="text-center">
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.signInTitle}</h2>
        <p className="mt-2 text-sm text-slate-500">{t.signInSubtitle}</p>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label={t.signInTitle} className="mt-8 grid grid-cols-2 rounded-full bg-slate-100 p-1">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => {
              setTab(id)
              setError("")
            }}
            className={`rounded-full py-2 text-sm font-semibold transition ${
              tab === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "signin" ? (
        <div id="panel-signin" role="tabpanel" aria-labelledby="tab-signin" className="mt-8 space-y-5">
          {error && <AuthAlert kind="error">{error}</AuthAlert>}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.email}
              </label>
              <div className="relative">
                <EnvelopeIcon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className={authInput}
                  placeholder={t.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  {t.password}
                </label>
                <Link href="/auth/forgot-password" className="text-xs font-semibold text-blue-600 hover:text-blue-500">
                  {t.forgotPasswordLink}
                </Link>
              </div>
              <div className="relative">
                <LockClosedIcon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className={`${authInput} pr-11`}
                  placeholder={t.passwordPlaceholder}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoading} className={authButton}>
              {isLoading ? t.signingIn : t.signIn}
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            {t.orDivider}
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <GoogleSignInButton onCredential={(credential) => signInWith(() => loginWithGoogle(credential))} onError={setError} />

          <p className="pt-2 text-center text-sm text-slate-500">
            {t.noAccountPrompt}{" "}
            <button type="button" onClick={() => setTab("signup")} className="font-semibold text-blue-600 hover:text-blue-500">
              {t.authSignUpTab}
            </button>
          </p>
        </div>
      ) : (
        <div id="panel-signup" role="tabpanel" aria-labelledby="tab-signup" className="mt-8 space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">{t.signupIntro}</p>

          <SignupOption href="/auth/apply/school" icon={BuildingOffice2Icon} title={t.applyAsSchool} desc={t.signupSchoolDesc} />
          <SignupOption href="/auth/apply/parent" icon={UserGroupIcon} title={t.applyAsParent} desc={t.signupParentDesc} />

          <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-100">
            <AcademicCapIcon aria-hidden className="mt-0.5 h-5 w-5 flex-none text-slate-400" />
            {t.signupTeacherNote}
          </p>

          <p className="pt-2 text-center text-sm text-slate-500">
            {t.haveAccountPrompt}{" "}
            <button type="button" onClick={() => setTab("signin")} className="font-semibold text-blue-600 hover:text-blue-500">
              {t.signIn}
            </button>
          </p>
        </div>
      )}
    </AuthShell>
  )
}

function SignupOption({
  href,
  icon: Icon,
  title,
  desc,
}: {
  href: string
  icon: typeof BuildingOffice2Icon
  title: string
  desc: string
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl p-4 ring-1 ring-slate-200 transition hover:bg-blue-50/50 hover:ring-blue-300"
    >
      <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-[#2f6bff] to-[#1446c0] text-white shadow-md shadow-blue-600/25">
        <Icon className="h-6 w-6" />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{desc}</span>
      </span>
      <ArrowRightIcon aria-hidden className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-600" />
    </Link>
  )
}
