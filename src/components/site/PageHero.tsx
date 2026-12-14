import type { ReactNode } from "react"
import { SparklesIcon } from "@heroicons/react/24/outline"
import { PAGE_BG } from "./theme"

// Hero band for the inner public pages (about, contact): the landing page's
// dark gradient with the light curved shape on the right, the text on the left
// and an illustration on the right. SiteNav relies on the light shape being there.
export default function PageHero({
  eyebrow,
  title,
  highlight,
  subtitle,
  art,
}: {
  eyebrow: string
  title: string
  highlight: string
  subtitle: string
  art: ReactNode
}) {
  return (
    <header className="relative isolate overflow-hidden bg-gradient-to-br from-[#0a1f5c] via-[#1446c0] to-[#1fb3e6] pb-36 text-white">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 -z-10 h-96 w-96 rounded-full bg-cyan-300/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-[16%] -top-[30%] -z-10 hidden h-[150%] w-[62%] rounded-[50%] bg-gradient-to-br from-white via-[#eef4ff] to-[#cfe0ff] shadow-[-30px_0_80px_rgba(56,189,248,0.25)] lg:block" />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 pt-36 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pt-40">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-cyan-100 ring-1 ring-white/20 backdrop-blur">
            <SparklesIcon className="h-4 w-4" />
            {eyebrow}
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            {title}{" "}
            <span className="block bg-gradient-to-r from-cyan-200 to-white bg-clip-text text-transparent">{highlight}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-blue-50/85">{subtitle}</p>
        </div>
        <div aria-hidden className="relative mx-auto hidden w-full max-w-[22rem] sm:block">
          {art}
        </div>
      </div>

      <svg aria-hidden className="absolute inset-x-0 bottom-0 h-24 w-full sm:h-32" viewBox="0 0 1440 160" preserveAspectRatio="none">
        <path fill={PAGE_BG} d="M0,96 C240,160 480,160 720,112 C960,64 1200,32 1440,80 L1440,160 L0,160 Z" />
      </svg>
    </header>
  )
}

// The glowing ring used across the site, sized for PageHero. Put the
// illustration inside it as children.
export function GlowRing({ children, extras }: { children: ReactNode; extras?: ReactNode }) {
  return (
    <div className="relative aspect-square w-full">
      <div className="absolute inset-2 rounded-full bg-cyan-300/50 blur-3xl motion-safe:animate-glow" />
      <div className="absolute inset-[-22px] rounded-full border-2 border-dashed border-sky-300/60 motion-safe:animate-spin-slow" />
      <div className="absolute inset-[14px] overflow-hidden rounded-full bg-gradient-to-b from-[#e0edff] via-[#c4dbff] to-[#8fbaff]">
        <div className="absolute left-1/2 top-[12%] h-1/2 w-1/2 -translate-x-1/2 rounded-full bg-white/50 blur-2xl" />
        {children}
      </div>
      <div className="absolute inset-0 rounded-full border-[14px] border-cyan-300 shadow-[0_0_50px_8px_rgba(56,189,248,0.6),inset_0_0_30px_rgba(56,189,248,0.55)]" />
      <div className="absolute inset-[12px] rounded-full ring-2 ring-white/70" />
      {extras}
    </div>
  )
}
