"use client"

import Link from "next/link"
import { useEffect, useState, type ComponentType, type ReactNode, type SVGProps } from "react"
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BanknotesIcon,
  BellIcon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  ClipboardDocumentCheckIcon,
  CloudArrowUpIcon,
  EnvelopeIcon,
  LanguageIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { GlossyBubble as Bubble, StudentIllustration } from "@/components/illustrations/Student"
import SiteNav from "@/components/site/SiteNav"
import SiteFooter from "@/components/site/SiteFooter"
import { PAGE_BG } from "@/components/site/theme"
import { localeNames, type Locale } from "@/lib/i18n/translations"

type Icon = ComponentType<SVGProps<SVGSVGElement>>


export default function Home() {
  const { t, locale, setLocale } = useLanguage()
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [step, setStep] = useState(0)

  const phrases = [
    { text: t.heroPhrase1, tag: t.heroTagForSchools },
    { text: t.heroPhrase2, tag: t.heroTagForParents },
  ]

  // Rotate the hero phrase.
  useEffect(() => {
    const id = setInterval(() => setPhraseIndex((i) => (i + 1) % 2), 3500)
    return () => clearInterval(id)
  }, [])

  // Advance the "how it works" card. Restarting on every change means a
  // click gives the visitor a full interval before it moves on again.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setTimeout(() => setStep((s) => (s + 1) % 4), 4500)
    return () => clearTimeout(id)
  }, [step])

  const highlights: { icon: Icon; label: string }[] = [
    { icon: ChartBarIcon, label: t.heroHighlightMarks },
    { icon: ChatBubbleLeftRightIcon, label: t.heroHighlightMessaging },
    { icon: BanknotesIcon, label: t.heroHighlightFees },
    { icon: BriefcaseIcon, label: t.heroHighlightCareers },
  ]

  const portals: { icon: Icon; title: string; desc: string; href: string; cta: string; tint: string }[] = [
    {
      icon: UserGroupIcon,
      title: t.portalParentTitle,
      desc: t.portalParentDesc,
      href: "/auth/apply/parent",
      cta: t.applyAsParent,
      tint: "from-sky-400 to-blue-600",
    },
    {
      icon: AcademicCapIcon,
      title: t.portalTeacherTitle,
      desc: t.portalTeacherDesc,
      href: "/auth/signin",
      cta: t.signIn,
      tint: "from-cyan-400 to-teal-600",
    },
    {
      icon: BuildingOffice2Icon,
      title: t.portalSchoolTitle,
      desc: t.portalSchoolDesc,
      href: "/auth/apply/school",
      cta: t.applyAsSchool,
      tint: "from-indigo-400 to-blue-700",
    },
    {
      icon: ShieldCheckIcon,
      title: t.portalPlatformTitle,
      desc: t.portalPlatformDesc,
      href: "/auth/signin",
      cta: t.signIn,
      tint: "from-blue-500 to-violet-700",
    },
  ]

  const steps: { icon: Icon; title: string; desc: string }[] = [
    { icon: CloudArrowUpIcon, title: t.howStep1Title, desc: t.howStep1Desc },
    { icon: ClipboardDocumentCheckIcon, title: t.howStep2Title, desc: t.howStep2Desc },
    { icon: BellIcon, title: t.howStep3Title, desc: t.howStep3Desc },
    { icon: ChatBubbleLeftRightIcon, title: t.howStep4Title, desc: t.howStep4Desc },
  ]

  // Sample figures for the illustration only.
  const mockSubjects = [
    { name: t.mockMath, score: 86 },
    { name: t.mockEnglish, score: 74 },
    { name: t.mockScience, score: 91 },
  ]
  const mockAverage = Math.round(mockSubjects.reduce((sum, s) => sum + s.score, 0) / mockSubjects.length)

  const active = steps[step]
  const ActiveIcon = active.icon

  return (
    <div className="landing min-h-screen overflow-x-clip" style={{ backgroundColor: PAGE_BG }}>
      <SiteNav />

      {/* ───────────────────────── Hero ───────────────────────── */}
      <header className="relative isolate overflow-hidden bg-gradient-to-br from-[#0a1f5c] via-[#1446c0] to-[#1fb3e6] pb-32 text-white">
        {/* Soft light blobs */}
        <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 -z-10 h-96 w-96 rounded-full bg-cyan-300/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute right-0 top-1/3 -z-10 h-[28rem] w-[28rem] rounded-full bg-sky-300/25 blur-3xl" />
        {/* Light curved area behind the illustration, as in the design */}
        <div aria-hidden className="pointer-events-none absolute -right-[16%] -top-[30%] -z-10 hidden h-[150%] w-[66%] rounded-[50%] bg-gradient-to-br from-white via-[#eef4ff] to-[#cfe0ff] shadow-[-30px_0_80px_rgba(56,189,248,0.25)] lg:block" />

        {/* Hero content */}
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 pt-28 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pt-32">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-cyan-100 ring-1 ring-white/20 backdrop-blur">
              <SparklesIcon className="h-4 w-4" />
              <span key={phraseIndex} className="motion-safe:animate-[fadeIn_0.6s_ease]">
                {phrases[phraseIndex].tag}
              </span>
            </span>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl xl:text-[3.5rem]">
              {t.heroTransform}{" "}
              <span
                key={phraseIndex}
                className="block bg-gradient-to-r from-cyan-200 to-white bg-clip-text text-transparent motion-safe:animate-[fadeIn_0.6s_ease]"
              >
                {phrases[phraseIndex].text}
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-relaxed text-blue-50/85">{t.heroSubtitle}</p>

            <ul className="mt-6 flex max-w-2xl flex-wrap gap-x-6 gap-y-3">
              {highlights.map(({ icon: HIcon, label }) => (
                <li key={label} className="flex items-center gap-2 text-sm font-medium text-white/90">
                  <HIcon className="h-5 w-5 flex-none text-cyan-200" />
                  {label}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/auth/signin"
                className="group inline-flex items-center justify-center rounded-full bg-white px-7 py-3.5 text-base font-semibold text-[#1446c0] shadow-lg shadow-blue-900/30 transition hover:bg-cyan-50"
              >
                {t.getStarted}
                <ArrowRightIcon className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/auth/apply/school"
                className="inline-flex items-center justify-center rounded-full bg-white/10 px-7 py-3.5 text-base font-semibold text-white ring-1 ring-white/40 backdrop-blur transition hover:bg-white/20"
              >
                {t.applyAsSchool}
              </Link>
            </div>
          </div>

          {/* Illustration: glowing ring around a student, with a sample report card */}
          <div aria-hidden className="relative mx-auto hidden aspect-square w-full max-w-[25rem] sm:block">
            <div className="absolute inset-2 rounded-full bg-cyan-300/50 blur-3xl motion-safe:animate-glow" />
            <div className="absolute inset-[-26px] rounded-full border-2 border-dashed border-sky-300/60 motion-safe:animate-spin-slow" />

            {/* Student inside the ring */}
            <div className="absolute inset-[16px] overflow-hidden rounded-full bg-gradient-to-b from-[#e0edff] via-[#c4dbff] to-[#8fbaff]">
              <div className="absolute left-1/2 top-[12%] h-1/2 w-1/2 -translate-x-1/2 rounded-full bg-white/50 blur-2xl" />
              <StudentIllustration className="absolute inset-0 h-full w-full" />
            </div>
            <div className="absolute inset-0 rounded-full border-[16px] border-cyan-300 shadow-[0_0_50px_8px_rgba(56,189,248,0.6),inset_0_0_30px_rgba(56,189,248,0.55)]" />
            <div className="absolute inset-[14px] rounded-full ring-2 ring-white/70" />

            {/* Sample report card */}
            <div className="absolute -left-[10%] bottom-[4%] w-56 rounded-2xl bg-white/95 p-4 text-slate-800 shadow-2xl shadow-blue-950/30 ring-1 ring-white backdrop-blur motion-safe:animate-float" style={{ animationDelay: "0.4s" }}>
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white">
                  <AcademicCapIcon className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <p className="text-[11px] text-slate-500">{t.mockYourChild}</p>
                  <p className="text-xs font-bold">{t.mockReportTitle}</p>
                </div>
                <span className="ml-auto text-base font-extrabold text-blue-700">{mockAverage}%</span>
              </div>
              <div className="mt-3 space-y-1.5">
                {mockSubjects.map((s) => (
                  <div key={s.name} className="h-1.5 rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-600" style={{ width: `${s.score}%` }} />
                  </div>
                ))}
              </div>
              <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <CheckIcon className="h-3 w-3" />
                {t.mockApproved}
              </div>
            </div>

            {/* Glossy floating bubbles */}
            <Bubble icon={EnvelopeIcon} size="lg" className="-left-[6%] top-[12%]" delay="0s" />
            <Bubble icon={BellIcon} size="sm" className="left-[22%] -top-[7%]" delay="1.8s" />
            <Bubble icon={ChartBarIcon} size="md" className="right-[4%] -top-[4%]" delay="1.1s" />
            <Bubble icon={ChatBubbleLeftRightIcon} size="lg" className="-right-[10%] top-[34%]" delay="0.6s" />
            <Bubble icon={AcademicCapIcon} size="sm" className="-right-[3%] bottom-[16%]" delay="2.3s" />
            <Bubble icon={UserGroupIcon} size="md" className="bottom-[-6%] right-[26%]" delay="1.5s" />
            <Bubble icon={BanknotesIcon} size="sm" className="-left-[9%] top-[46%]" delay="2.8s" />
            <Bubble icon={ShieldCheckIcon} size="sm" className="right-[18%] top-[14%]" delay="3.2s" tone="white" />
          </div>
        </div>

        {/* Wave */}
        <svg
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-28 w-full sm:h-36"
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
        >
          <path
            fill={PAGE_BG}
            d="M0,96 C240,160 480,160 720,112 C960,64 1200,32 1440,80 L1440,160 L0,160 Z"
          />
        </svg>
      </header>

      <main>
        {/* ─────────────── Portals + how it works (overlapping panel) ─────────────── */}
        <section className="relative z-10 mx-auto -mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 rounded-3xl bg-white p-6 shadow-xl shadow-blue-900/10 ring-1 ring-slate-100 sm:p-8 lg:grid-cols-[1.6fr_1fr] lg:p-10">
            {/* Portals */}
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">{t.portalsEyebrow}</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.portalsTitle}</h2>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {portals.map(({ icon: PIcon, title, desc, href, cta, tint }) => (
                  <article
                    key={title}
                    className="group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-blue-900/10"
                  >
                    <div className={`relative flex h-28 items-center justify-center overflow-hidden bg-gradient-to-br ${tint}`}>
                      <div aria-hidden className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15" />
                      <div aria-hidden className="absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-white/10" />
                      <PIcon aria-hidden className="relative h-12 w-12 text-white drop-shadow" />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-base font-bold text-slate-900">{title}</h3>
                      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{desc}</p>
                      <Link
                        href={href}
                        className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-blue-50 px-4 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-600 hover:text-white"
                      >
                        {cta}
                        <ArrowRightIcon className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* How it works */}
            <aside className="flex flex-col">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:mt-7">{t.howTitle}</h2>

              <div className="relative mt-8 flex-1 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2a78] to-[#1446c0] p-6 text-white">
                <div aria-hidden className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cyan-400/40 blur-2xl" />
                <div aria-hidden className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-cyan-300/20 blur-xl" />

                <div className="relative flex gap-3" role="tablist" aria-label={t.howTitle}>
                  {steps.map(({ icon: SIcon, title }, i) => (
                    <button
                      key={title}
                      type="button"
                      role="tab"
                      aria-selected={i === step}
                      aria-label={`${t.howStepLabel} ${i + 1}: ${title}`}
                      onClick={() => setStep(i)}
                      className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                        i === step ? "bg-cyan-300 text-[#0d2a78] shadow-lg shadow-cyan-400/40" : "bg-white/10 text-white hover:bg-white/20"
                      }`}
                    >
                      <SIcon className="h-5 w-5" />
                    </button>
                  ))}
                </div>

                {/* Progress */}
                <div className="relative mt-6 flex items-center" aria-hidden>
                  <div className="h-1 w-full rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-cyan-300 transition-all duration-500"
                      style={{ width: `${(step / (steps.length - 1)) * 100}%` }}
                    />
                  </div>
                  {steps.map((_, i) => (
                    <span
                      key={i}
                      className={`absolute h-3 w-3 -translate-x-1/2 rounded-full ring-2 ring-[#123a9f] transition-colors ${
                        i <= step ? "bg-cyan-300" : "bg-white/40"
                      }`}
                      style={{ left: `${(i / (steps.length - 1)) * 100}%` }}
                    />
                  ))}
                </div>

                <div key={step} className="relative mt-8 motion-safe:animate-[fadeIn_0.5s_ease]" role="tabpanel">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    <ActiveIcon className="h-4 w-4" />
                    {t.howStepLabel} {step + 1} / {steps.length}
                  </div>
                  <h3 className="mt-2 text-xl font-bold">{active.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-blue-100/85">{active.desc}</p>
                </div>

                <ol className="relative mt-8 space-y-2 border-t border-white/10 pt-6">
                  {steps.map(({ title }, i) => (
                    <li
                      key={title}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                        i === step ? "bg-white/10 font-semibold text-white" : "text-blue-100/70"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold ${
                          i < step ? "bg-cyan-300 text-[#0d2a78]" : i === step ? "bg-white text-[#0d2a78]" : "bg-white/10"
                        }`}
                      >
                        {i < step ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      {title}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-700">{t.howCtaPrompt}</p>
                <Link
                  href="/auth/apply/school"
                  className="inline-flex items-center gap-1 rounded-full bg-[#1446c0] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0d2a78]"
                >
                  {t.applyAsSchool}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </div>
            </aside>
          </div>
        </section>

        {/* ───────────────────────── Features ───────────────────────── */}
        <section id="features" className="relative mx-auto max-w-7xl scroll-mt-8 px-6 py-24 lg:px-8">
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-24 -z-10 h-72 w-full max-w-[40rem] -translate-x-1/2 rounded-full bg-cyan-200/30 blur-3xl" />

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-blue-700 ring-1 ring-blue-100">
                <SparklesIcon className="h-3.5 w-3.5" />
                {t.footerFeatures}
              </span>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                {t.featuresTitle}{" "}
                <span className="bg-gradient-to-r from-blue-700 to-cyan-500 bg-clip-text text-transparent">{t.featuresSubtitle}</span>
              </h2>
            </div>
            <p className="max-w-md text-lg leading-relaxed text-slate-600">{t.featuresDesc}</p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Marks: the headline feature, styled like the hero */}
            <div className="group relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0a1f5c] via-[#1238a8] to-[#1d6fe0] p-8 text-white shadow-xl shadow-blue-900/20 md:col-span-2">
              <div aria-hidden className="absolute -right-20 -top-20 -z-10 h-64 w-64 rounded-full bg-cyan-400/40 blur-3xl transition-transform duration-700 group-hover:scale-110" />
              <div className="grid items-center gap-8 sm:grid-cols-2">
                <div>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                    <ClipboardDocumentCheckIcon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-6 text-2xl font-bold">{t.featureMarksTitle}</h3>
                  <p className="mt-3 leading-relaxed text-blue-100/85">{t.featureMarksDesc}</p>
                </div>
                <div aria-hidden className="space-y-3 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur">
                  {mockSubjects.map((s) => (
                    <div key={s.name} className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5">
                      <span className="flex-1 text-sm font-medium">{s.name}</span>
                      <span className="text-sm font-bold text-cyan-200">{s.score}%</span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-emerald-950">
                        <CheckIcon className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  ))}
                  <p className="flex items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-emerald-300">
                    <ShieldCheckIcon className="h-4 w-4" />
                    {t.mockApproved}
                  </p>
                </div>
              </div>
            </div>

            {/* Messaging */}
            <FeatureCard icon={ChatBubbleLeftRightIcon} tint="bg-violet-50 text-violet-600 ring-violet-100" title={t.featureMessagingTitle} desc={t.featureMessagingDesc}>
              <div aria-hidden className="space-y-2">
                <div className="w-4/5 rounded-2xl rounded-bl-sm bg-slate-100 px-3 py-2.5">
                  <div className="h-1.5 w-11/12 rounded-full bg-slate-300" />
                  <div className="mt-1.5 h-1.5 w-2/3 rounded-full bg-slate-300" />
                </div>
                <div className="ml-auto w-3/5 rounded-2xl rounded-br-sm bg-gradient-to-r from-violet-500 to-blue-600 px-3 py-2.5">
                  <div className="h-1.5 w-full rounded-full bg-white/60" />
                  <div className="mt-1.5 h-1.5 w-1/2 rounded-full bg-white/60" />
                </div>
              </div>
            </FeatureCard>

            {/* Fees */}
            <FeatureCard icon={BanknotesIcon} tint="bg-emerald-50 text-emerald-600 ring-emerald-100" title={t.featureFeesTitle} desc={t.featureFeesDesc}>
              <div aria-hidden className="flex items-center gap-4">
                <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="none" stroke="#d1fae5" strokeWidth="5" />
                  <circle cx="18" cy="18" r="15" fill="none" stroke="#10b981" strokeWidth="5" strokeLinecap="round" strokeDasharray="66 100" pathLength="100" />
                </svg>
                <div className="flex-1 space-y-2">
                  <div className="h-2 w-full rounded-full bg-emerald-100"><div className="h-full w-2/3 rounded-full bg-emerald-500" /></div>
                  <div className="h-2 w-full rounded-full bg-slate-100"><div className="h-full w-1/3 rounded-full bg-slate-300" /></div>
                </div>
              </div>
            </FeatureCard>

            {/* Discipline */}
            <FeatureCard icon={ScaleIcon} tint="bg-amber-50 text-amber-600 ring-amber-100" title={t.featureDisciplineTitle} desc={t.featureDisciplineDesc}>
              <div aria-hidden className="flex gap-2">
                {["bg-emerald-500", "bg-emerald-500", "bg-rose-400", "bg-emerald-500"].map((c, i) => (
                  <span key={i} className="flex h-9 flex-1 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-100">
                    <span className={`h-2.5 w-2.5 rounded-full ${c}`} />
                  </span>
                ))}
              </div>
            </FeatureCard>

            {/* Careers */}
            <FeatureCard icon={BriefcaseIcon} tint="bg-sky-50 text-sky-600 ring-sky-100" title={t.featureCareersTitle} desc={t.featureCareersDesc}>
              <div aria-hidden className="flex h-14 items-end gap-2">
                {[35, 55, 45, 75, 95].map((h, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-t-md bg-gradient-to-t from-sky-400 to-blue-600 opacity-80 transition-opacity group-hover:opacity-100"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </FeatureCard>

            {/* Languages: the chips really switch the page language */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-cyan-50 via-white to-blue-50 p-8 ring-1 ring-blue-100 md:col-span-2 lg:col-span-3">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-5">
                  <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-md shadow-blue-600/30">
                    <LanguageIcon className="h-6 w-6" />
                  </span>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{t.featureLanguagesTitle}</h3>
                    <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">{t.featureLanguagesDesc}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(localeNames) as Locale[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLocale(l)}
                      aria-pressed={locale === l}
                      className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                        locale === l
                          ? "bg-[#1446c0] text-white shadow-md shadow-blue-600/30"
                          : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-blue-300"
                      }`}
                    >
                      {localeNames[l]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───────────────────────── Call to action ───────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
          <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0a1f5c] via-[#1446c0] to-[#1fb3e6] px-6 py-16 text-center text-white sm:px-12">
            <div aria-hidden className="absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-cyan-300/30 blur-3xl" />
            <div aria-hidden className="absolute -bottom-24 -left-16 -z-10 h-72 w-72 rounded-full bg-sky-300/20 blur-3xl" />
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t.ctaTitle} <span className="text-cyan-200">{t.ctaSubtitle}</span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-blue-50/85">{t.ctaDesc}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/auth/signin"
                className="inline-flex items-center justify-center rounded-full bg-white px-7 py-3.5 font-semibold text-[#1446c0] transition hover:bg-cyan-50"
              >
                {t.getStarted}
                <ArrowRightIcon className="ml-2 h-5 w-5" />
              </Link>
              <Link
                href="/auth/apply/school"
                className="inline-flex items-center justify-center rounded-full px-7 py-3.5 font-semibold text-white ring-1 ring-white/50 transition hover:bg-white/10"
              >
                {t.applyAsSchool}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

function FeatureCard({
  icon: FIcon,
  tint,
  title,
  desc,
  children,
}: {
  icon: Icon
  tint: string
  title: string
  desc: string
  children: ReactNode
}) {
  return (
    <div className="group flex flex-col rounded-3xl bg-white p-7 ring-1 ring-slate-200 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/10 hover:ring-blue-200">
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${tint}`}>
        <FIcon className="h-6 w-6" />
      </span>
      <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{desc}</p>
      <div className="mt-6">{children}</div>
    </div>
  )
}

