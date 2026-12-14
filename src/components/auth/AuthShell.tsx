"use client"

import Link from "next/link"
import type { ComponentType, InputHTMLAttributes, ReactNode, SVGProps } from "react"
import {
  ArrowLeftIcon,
  BellIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  EnvelopeIcon,
  LockClosedIcon,
} from "@heroicons/react/24/outline"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import LanguageToggle from "@/components/LanguageToggle"
import Logo from "@/components/site/Logo"
import { GlossyBubble, StudentIllustration } from "@/components/illustrations/Student"

// Two-panel layout shared by the auth pages: a blue welcome panel with an
// illustration on the left (hidden on small screens) and the form on the right.
export default function AuthShell({
  panelTitle,
  panelText,
  children,
}: {
  panelTitle: string
  panelText: string
  children: ReactNode
}) {
  const { t } = useLanguage()
  const year = new Date().getFullYear()

  return (
    <div className="landing flex min-h-screen items-center justify-center bg-[#eef3fb] p-4 sm:p-8">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[2rem] bg-white shadow-2xl shadow-blue-900/10 lg:h-[min(48rem,calc(100dvh-4rem))] lg:grid-cols-2">
        {/* Welcome panel */}
        <aside className="relative isolate hidden flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#2f6bff] via-[#1446c0] to-[#0a1f5c] p-10 text-white lg:flex">
          <div aria-hidden className="absolute -left-24 -top-24 -z-10 h-72 w-72 rounded-full bg-cyan-300/25 blur-3xl" />
          <div aria-hidden className="absolute -bottom-24 -right-16 -z-10 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />

          <Link href="/" className="inline-block self-start">
            <Logo variant="onDark" className="h-10 w-auto" priority />
          </Link>

          <div className="my-auto py-[min(2.5rem,4vh)]">
            <div className="text-center">
              <h1 className="text-3xl font-extrabold tracking-tight xl:text-4xl">{panelTitle}</h1>
              <p className="mx-auto mt-3 max-w-sm text-blue-100/85">{panelText}</p>
            </div>

            <Illustration />
          </div>

          <p className="pt-6 text-center text-xs text-blue-100/70">
            © {year} Teleparenting School Management System. {t.footerRights}
          </p>
        </aside>

        {/* Form side */}
        <main className="flex flex-col p-6 sm:p-10 lg:min-h-0 lg:pb-0">
          <div className="flex items-center justify-between">
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-blue-600">
              <ArrowLeftIcon className="h-4 w-4" />
              {t.backToHome}
            </Link>
            <LanguageToggle />
          </div>
          {/* On large screens only this part scrolls; the row above stays put. Short
              forms stay centred, long ones scroll with soft fades at the edges. */}
          <div className="lg:-mx-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-4 lg:[mask-image:linear-gradient(to_bottom,transparent,black_1.5rem,black_calc(100%-2rem),transparent)]">
            <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center py-10">
              {/* The blue panel (with the logo) is hidden on small screens */}
              <Logo variant="onLight" className="mx-auto mb-8 h-9 w-auto lg:hidden" />
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

// The landing page's student in a glowing ring, with a tick and a padlock badge.
function Illustration() {
  return (
    <div aria-hidden className="relative mx-auto mt-[min(3rem,5vh)] aspect-square w-[clamp(9rem,34vh,18rem)]">
      <div className="absolute inset-2 rounded-full bg-cyan-300/40 blur-3xl motion-safe:animate-glow" />
      <div className="absolute inset-[-20px] rounded-full border-2 border-dashed border-white/30 motion-safe:animate-spin-slow" />

      <div className="absolute inset-[12px] overflow-hidden rounded-full bg-gradient-to-b from-[#e0edff] via-[#c4dbff] to-[#8fbaff]">
        <div className="absolute left-1/2 top-[12%] h-1/2 w-1/2 -translate-x-1/2 rounded-full bg-white/50 blur-2xl" />
        <StudentIllustration className="absolute inset-0 h-full w-full" />
      </div>
      <div className="absolute inset-0 rounded-full border-[12px] border-cyan-300 shadow-[0_0_44px_6px_rgba(56,189,248,0.6),inset_0_0_24px_rgba(56,189,248,0.55)]" />
      <div className="absolute inset-[10px] rounded-full ring-2 ring-white/70" />

      <span className="absolute -right-2 top-2 flex h-[clamp(2.5rem,6vh,3.5rem)] w-[clamp(2.5rem,6vh,3.5rem)] items-center justify-center rounded-full bg-emerald-400 text-emerald-950 shadow-lg shadow-emerald-900/30 ring-4 ring-white/40 motion-safe:animate-float">
        <CheckIcon className="h-7 w-7" strokeWidth={2.5} />
      </span>
      <span
        className="absolute -left-4 bottom-8 flex h-[clamp(2.5rem,6vh,3.5rem)] w-[clamp(2.5rem,6vh,3.5rem)] items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-lg shadow-amber-900/30 ring-4 ring-white/40 motion-safe:animate-float"
        style={{ animationDelay: "1.5s" }}
      >
        <LockClosedIcon className="h-7 w-7" />
      </span>
      <GlossyBubble icon={EnvelopeIcon} size="md" className="-left-8 top-10" delay="0.7s" />
      <GlossyBubble icon={ChatBubbleLeftRightIcon} size="sm" className="-right-6 bottom-14" delay="2.2s" />
      <GlossyBubble icon={BellIcon} size="sm" className="bottom-[-14px] right-16" delay="1.1s" tone="white" />
    </div>
  )
}

// Shared form styles, so every auth page looks the same.
export const authInput =
  "block w-full rounded-xl border-0 bg-slate-50 py-3 pl-11 pr-3 text-sm text-slate-900 ring-1 ring-slate-200 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
export const authButton =
  "flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#2f6bff] to-[#1446c0] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"

export function AuthAlert({ kind, children }: { kind: "error" | "success"; children: ReactNode }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-xl px-4 py-3 text-sm ${
        kind === "error" ? "bg-red-50 text-red-700 ring-1 ring-red-100" : "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100"
      }`}
    >
      {children}
    </div>
  )
}

// A labelled input with an icon inside it on the left.
export function AuthField({
  id,
  label,
  icon: Icon,
  ...input
}: { id: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <Icon aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input id={id} className={authInput} {...input} />
      </div>
    </div>
  )
}

// A numbered group of fields inside a longer form.
export function AuthSection({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-4 flex items-center gap-3 text-sm font-bold text-slate-900">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 ring-1 ring-blue-100">
          {step}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}
