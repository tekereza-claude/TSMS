"use client"

import type { ComponentType, ReactNode, SVGProps } from "react"
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline"
import { StudentIllustration } from "@/components/illustrations/Student"

// Building blocks shared by every dashboard, so they all look the same.

type Icon = ComponentType<SVGProps<SVGSVGElement>>

export const panelClass = "rounded-[1.75rem] bg-white shadow-[0_10px_35px_-18px_rgba(20,75,148,0.25)] ring-1 ring-slate-900/[0.04]"

export function Panel({
  title, action, children, className = "", bodyClassName = "",
}: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={`${panelClass} p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-extrabold tracking-tight text-slate-900">{title}</h2>}
          {action}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}

// A small link-style button for panel headers ("See all").
export function PanelLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-xs font-bold text-indigo-600 underline-offset-4 hover:underline">
      {children}
    </button>
  )
}

const TONES = {
  indigo:  "from-indigo-500 to-indigo-600 shadow-indigo-500/30",
  sky:     "from-sky-400 to-blue-500 shadow-sky-500/30",
  emerald: "from-emerald-400 to-emerald-600 shadow-emerald-500/30",
  amber:   "from-amber-400 to-orange-500 shadow-amber-500/30",
  violet:  "from-violet-500 to-fuchsia-500 shadow-violet-500/30",
  rose:    "from-rose-400 to-rose-600 shadow-rose-500/30",
} as const
export type Tone = keyof typeof TONES

export function StatCard({ label, value, icon: I, tone = "indigo", hint }: { label: string; value: ReactNode; icon: Icon; tone?: Tone; hint?: ReactNode }) {
  return (
    <div className={`${panelClass} flex flex-col gap-3 p-4 sm:p-5`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${TONES[tone]}`}>
        <I className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold leading-tight text-slate-500">{label}</p>
        <p className="mt-1 break-words text-xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-2xl">{value}</p>
        {hint && <p className="truncate text-[11px] text-slate-400">{hint}</p>}
      </div>
    </div>
  )
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{children}</div>
}

// "Hello Grace!" banner with the student illustration.
export function WelcomeCard({ name, children, action }: { name: string; children: ReactNode; action?: ReactNode }) {
  const first = name.trim().split(/\s+/)[0] || name
  return (
    <section className={`${panelClass} relative overflow-hidden p-6 sm:p-8`}>
      <span className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full bg-indigo-100/80" aria-hidden="true" />
      <span className="pointer-events-none absolute right-36 -bottom-20 h-40 w-40 rounded-full bg-sky-100/70" aria-hidden="true" />
      <div className="relative flex items-center gap-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.75rem]">Hello {first}!</h2>
          <div className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">{children}</div>
          {action && <div className="mt-4">{action}</div>}
        </div>
        <div className="relative hidden h-36 w-36 shrink-0 sm:block lg:h-40 lg:w-40">
          <span className="absolute inset-0 rounded-full bg-gradient-to-br from-indigo-200 to-sky-100 ring-8 ring-white" aria-hidden="true" />
          <StudentIllustration className="absolute inset-0 h-full w-full" />
        </div>
      </div>
    </section>
  )
}

export function WelcomeAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700">
      {children}
    </button>
  )
}

// Vertical bars with the value above each bar; a light track behind each.
export function BarChart({
  data, max, format = (v) => String(v), height = 176, empty = "No data yet.",
}: { data: { label: string; value: number }[]; max?: number; format?: (v: number) => string; height?: number; empty?: string }) {
  if (data.length === 0) return <p className="py-10 text-center text-sm text-slate-400">{empty}</p>
  const top = Math.max(1, max ?? Math.max(...data.map((d) => d.value)))
  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-fit items-end gap-3 sm:gap-4" role="list">
        {data.map((d, i) => (
          <div key={`${d.label}-${i}`} role="listitem" className="flex min-w-[2.75rem] flex-1 flex-col items-center" title={`${d.label}: ${format(d.value)}`}>
            <span className="mb-1.5 text-[11px] font-bold text-slate-700">{format(d.value)}</span>
            <div className="relative w-full max-w-[2.75rem] overflow-hidden rounded-xl bg-indigo-100" style={{ height }}>
              <div
                className="absolute inset-x-0 bottom-0 rounded-xl bg-gradient-to-t from-indigo-700 to-indigo-500 transition-[height] duration-700"
                style={{ height: `${Math.max(d.value > 0 ? 4 : 0, (d.value / top) * 100)}%` }}
              />
            </div>
            <span className="mt-2 w-full truncate text-center text-[11px] leading-tight text-slate-500">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// Donut showing a percentage, like a progress ring.
export function Ring({ value, label, sub, size = 84 }: { value: number; label: string; sub?: string; size?: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  const r = 15.5
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r={r} fill="none" stroke="var(--color-indigo-100)" strokeWidth="3.5" />
          <circle cx="18" cy="18" r={r} fill="none" stroke="url(#dash-ring)" strokeWidth="3.5" strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * c} ${c}`} />
          <defs>
            <linearGradient id="dash-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--color-indigo-400)" />
              <stop offset="100%" stopColor="var(--color-indigo-700)" />
            </linearGradient>
          </defs>
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-slate-900">{pct}%</span>
      </div>
      <p className="mt-2 line-clamp-2 text-xs font-semibold leading-tight text-slate-700">{label}</p>
      {sub && <p className="text-[11px] text-slate-400">{sub}</p>}
    </div>
  )
}

// A row in a list panel: icon or avatar, two lines of text, something on the right.
export function ListRow({ leading, title, sub, trailing }: { leading: ReactNode; title: ReactNode; sub?: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3.5 py-3">
      {leading}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-900">{title}</p>
        {sub && <p className="truncate text-xs text-slate-500">{sub}</p>}
      </div>
      {trailing}
    </div>
  )
}

export function IconDot({ icon: I, tone = "indigo" }: { icon: Icon; tone?: Tone }) {
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white ${TONES[tone]}`}>
      <I className="h-5 w-5" />
    </span>
  )
}

export function Spinner() {
  return (
    <div className="flex items-center justify-center py-32">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
    </div>
  )
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center" style={{ background: "#eef2fb" }}>
      <div className="h-14 w-14 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
    </div>
  )
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={`${panelClass} mx-auto max-w-lg p-8 text-center`}>
      <ExclamationTriangleIcon className="mx-auto mb-3 h-10 w-10 text-rose-500" />
      <p className="mb-4 text-sm font-medium text-slate-700">{message}</p>
      <button onClick={onRetry} className="rounded-full bg-indigo-600 px-5 py-2 text-sm font-bold text-white hover:bg-indigo-700">Retry</button>
    </div>
  )
}
