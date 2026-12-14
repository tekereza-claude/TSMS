"use client"

import Link from "next/link"
import { ArrowUpIcon, EnvelopeIcon } from "@heroicons/react/24/outline"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { localeNames, type Locale } from "@/lib/i18n/translations"
import Logo from "./Logo"
import { PAGE_BG } from "./theme"

export default function SiteFooter() {
  const { t, locale, setLocale } = useLanguage()
  const year = new Date().getFullYear()

  return (
      <footer className="relative isolate overflow-hidden bg-gradient-to-br from-[#0a1f5c] via-[#0f2d86] to-[#1446c0] text-white">
        {/* Curved top edge */}
        <svg aria-hidden className="absolute inset-x-0 top-0 h-16 w-full sm:h-24" viewBox="0 0 1440 100" preserveAspectRatio="none">
          <path fill={PAGE_BG} d="M0,0 L1440,0 L1440,30 C1200,90 960,100 720,70 C480,40 240,20 0,60 Z" />
        </svg>
        <div aria-hidden className="absolute -left-24 top-1/3 -z-10 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl" />
        <div aria-hidden className="absolute -right-24 bottom-0 -z-10 h-96 w-96 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="mx-auto max-w-7xl px-6 pt-32 lg:px-8">
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-12">
            {/* Brand */}
            <div className="col-span-2 lg:col-span-1">
              <Link href="/" className="inline-block">
                <Logo variant="onDark" className="h-12 w-auto" />
              </Link>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200/80">{t.landingNavTagline}</p>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-blue-100/75">{t.footerTagline}</p>

              <a
                href="mailto:support@tsms.com"
                className="mt-6 inline-flex items-center gap-3 rounded-full bg-white/10 py-2 pl-2 pr-5 text-sm font-medium ring-1 ring-white/15 transition hover:bg-white/15"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                  <EnvelopeIcon className="h-4 w-4" />
                </span>
                support@tsms.com
              </a>

              <div className="mt-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/50">{t.footerLanguage}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(Object.keys(localeNames) as Locale[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLocale(l)}
                      aria-pressed={locale === l}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        locale === l ? "bg-white text-[#0f2d86]" : "text-white/75 ring-1 ring-white/20 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {localeNames[l]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <FooterColumn
              title={t.footerProduct}
              links={[
                { href: "/#features", label: t.footerFeatures },
                { href: "/about", label: t.about },
              ]}
            />
            <FooterColumn
              title={t.footerCompany}
              links={[
                { href: "/contact", label: t.contact },
                { href: "/auth/signin", label: t.signIn },
              ]}
            />
            <FooterColumn
              title={t.getStarted}
              links={[
                { href: "/auth/apply/school", label: t.applyAsSchool },
                { href: "/auth/apply/parent", label: t.applyAsParent },
              ]}
            />
          </div>

          {/* Big faint wordmark */}
          <p aria-hidden className="pointer-events-none mt-16 select-none bg-gradient-to-b from-white/15 to-white/0 bg-clip-text text-center text-[22vw] font-extrabold leading-[0.8] tracking-tighter text-transparent lg:text-[16rem]">
            TSMS
          </p>

          <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 py-6 sm:flex-row">
            <p className="text-center text-sm text-white/60 sm:text-left">
              © {year} Teleparenting School Management System. {t.footerRights}
            </p>
            <button
              type="button"
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                })
              }
              className="group inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white/85 ring-1 ring-white/15 transition hover:bg-white/15 hover:text-white"
            >
              {t.footerBackToTop}
              <ArrowUpIcon className="h-4 w-4 transition-transform group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </footer>
  )
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="text-sm font-bold text-white">{title}</h3>
      <ul className="mt-5 space-y-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="group inline-flex items-center gap-2 text-sm text-blue-100/70 transition-colors hover:text-white">
              <span className="h-1 w-1 rounded-full bg-cyan-300/60 transition-all group-hover:w-3 group-hover:bg-cyan-300" />
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
