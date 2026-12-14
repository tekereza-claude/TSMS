"use client"

import Link from "next/link"
import {
  AcademicCapIcon,
  ArrowRightIcon,
  BuildingOffice2Icon,
  ChatBubbleLeftRightIcon,
  CheckBadgeIcon,
  ClipboardDocumentCheckIcon,
  DevicePhoneMobileIcon,
  HeartIcon,
  LanguageIcon,
  LockClosedIcon,
  PaperAirplaneIcon,
  ShieldCheckIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { GlossyBubble, StudentIllustration } from "@/components/illustrations/Student"
import PageHero, { GlowRing } from "@/components/site/PageHero"
import SiteFooter from "@/components/site/SiteFooter"
import SiteNav from "@/components/site/SiteNav"
import { PAGE_BG } from "@/components/site/theme"

export default function About() {
  const { t } = useLanguage()

  // Facts about the product itself, not marketing figures.
  const facts = [
    { value: "4", label: t.aboutFactRolesLabel, desc: t.aboutFactRolesDesc, icon: UserGroupIcon },
    { value: "3", label: t.aboutFactLanguagesLabel, desc: t.aboutFactLanguagesDesc, icon: LanguageIcon },
    { value: "1", label: t.aboutFactApprovalLabel, desc: t.aboutFactApprovalDesc, icon: CheckBadgeIcon },
    { value: "24/7", label: t.aboutFactAccessLabel, desc: t.aboutFactAccessDesc, icon: DevicePhoneMobileIcon },
  ]

  const values = [
    { icon: LockClosedIcon, title: t.valuePrivacyTitle, desc: t.valuePrivacyDesc, tint: "bg-violet-50 text-violet-600 ring-violet-100" },
    { icon: ClipboardDocumentCheckIcon, title: t.valueAccuracyTitle, desc: t.valueAccuracyDesc, tint: "bg-emerald-50 text-emerald-600 ring-emerald-100" },
    { icon: HeartIcon, title: t.valueInclusionTitle, desc: t.valueInclusionDesc, tint: "bg-rose-50 text-rose-500 ring-rose-100" },
    { icon: ChatBubbleLeftRightIcon, title: t.valuePartnershipTitle, desc: t.valuePartnershipDesc, tint: "bg-sky-50 text-sky-600 ring-sky-100" },
  ]

  const steps = [
    { icon: PaperAirplaneIcon, title: t.aboutJoin1Title, desc: t.aboutJoin1Desc },
    { icon: ShieldCheckIcon, title: t.aboutJoin2Title, desc: t.aboutJoin2Desc },
    { icon: BuildingOffice2Icon, title: t.aboutJoin3Title, desc: t.aboutJoin3Desc },
    { icon: UserGroupIcon, title: t.aboutJoin4Title, desc: t.aboutJoin4Desc },
  ]

  return (
    <div className="landing min-h-screen overflow-x-clip" style={{ backgroundColor: PAGE_BG }}>
      <SiteNav />

      <PageHero
        eyebrow={t.aboutEyebrow}
        title={t.aboutTitle}
        highlight={t.aboutTitleHighlight}
        subtitle={t.aboutSubtitle}
        art={
          <GlowRing
            extras={
              <>
                <GlossyBubble icon={AcademicCapIcon} size="lg" className="-left-[10%] top-[10%]" delay="0s" />
                <GlossyBubble icon={HeartIcon} size="md" className="-right-[8%] top-[30%]" delay="1.2s" />
                <GlossyBubble icon={LanguageIcon} size="sm" className="bottom-[2%] left-[8%]" delay="2s" tone="white" />
                <GlossyBubble icon={ChatBubbleLeftRightIcon} size="sm" className="-bottom-[4%] right-[20%]" delay="0.6s" />
              </>
            }
          >
            <StudentIllustration className="absolute inset-0 h-full w-full" />
          </GlowRing>
        }
      />

      <main>
        {/* Mission + facts, in a white panel that overlaps the hero */}
        <section className="relative z-10 mx-auto -mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 rounded-3xl bg-white p-6 shadow-xl shadow-blue-900/10 ring-1 ring-slate-100 sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">{t.aboutMissionEyebrow}</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{t.aboutMissionTitle}</h2>
              <p className="mt-5 leading-relaxed text-slate-600">{t.aboutMissionP1}</p>
              <p className="mt-4 leading-relaxed text-slate-600">{t.aboutMissionP2}</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2a78] to-[#1446c0] p-6 text-white sm:p-8">
              <div aria-hidden className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cyan-400/40 blur-2xl" />
              <h3 className="relative text-lg font-bold">{t.aboutFactsTitle}</h3>
              <dl className="relative mt-6 grid grid-cols-2 gap-4">
                {facts.map(({ value, label, desc, icon: FIcon }) => (
                  <div key={label} className="rounded-xl bg-white/10 p-4 ring-1 ring-white/15">
                    <FIcon aria-hidden className="h-5 w-5 text-cyan-200" />
                    <dt className="mt-3 flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold">{value}</span>
                      <span className="text-sm font-semibold text-cyan-100">{label}</span>
                    </dt>
                    <dd className="mt-1 text-xs leading-relaxed text-blue-100/80">{desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* Values */}
        <section className="mx-auto max-w-7xl px-6 py-24 lg:px-8">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{t.aboutValuesTitle}</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {values.map(({ icon: VIcon, title, desc, tint }) => (
              <div key={title} className="rounded-3xl bg-white p-7 ring-1 ring-slate-200 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/10 hover:ring-blue-200">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${tint}`}>
                  <VIcon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How a school joins */}
        <section className="mx-auto max-w-7xl px-6 pb-24 lg:px-8">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{t.aboutJoinTitle}</h2>
          <div className="relative mt-14">
          <div aria-hidden className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-0.5 bg-gradient-to-r from-cyan-300 via-blue-400 to-blue-600 md:block" />
          <ol className="relative grid gap-10 md:grid-cols-4 md:gap-6">
            {steps.map(({ icon: SIcon, title, desc }, i) => (
              <li key={title} className="relative text-center">
                <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 text-white shadow-lg shadow-blue-600/30 ring-4 ring-[#f6f8fd]">
                  <SIcon className="h-6 w-6" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-blue-700 shadow ring-1 ring-blue-100">
                    {i + 1}
                  </span>
                </span>
                <h3 className="mt-5 text-base font-bold text-slate-900">{title}</h3>
                <p className="mx-auto mt-2 max-w-[16rem] text-sm leading-relaxed text-slate-600">{desc}</p>
              </li>
            ))}
          </ol>
          </div>
        </section>

        {/* Call to action */}
        <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
          <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#0a1f5c] via-[#1446c0] to-[#1fb3e6] px-6 py-14 text-center text-white sm:px-12">
            <div aria-hidden className="absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-cyan-300/30 blur-3xl" />
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.aboutCtaTitle}</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-blue-50/85">{t.aboutCtaText}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/auth/apply/school"
                className="inline-flex items-center justify-center rounded-full bg-white px-7 py-3.5 font-semibold text-[#1446c0] transition hover:bg-cyan-50"
              >
                {t.applyAsSchool}
                <ArrowRightIcon className="ml-2 h-5 w-5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-full px-7 py-3.5 font-semibold text-white ring-1 ring-white/50 transition hover:bg-white/10"
              >
                {t.contact}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
