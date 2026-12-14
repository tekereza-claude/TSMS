"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSyncExternalStore } from "react"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import LanguageToggle from "@/components/LanguageToggle"
import Logo from "./Logo"

// Used on the public pages (home, about, contact). It expects a dark hero at the
// top of the page with the light curved shape on the right (see PageHero).

// Scroll position as an external store: true once the page has scrolled a little.
function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true })
  return () => window.removeEventListener("scroll", onChange)
}
const useScrolled = () =>
  useSyncExternalStore(subscribeToScroll, () => window.scrollY > 24, () => false)

// Floating, rounded navigation bar. Over the hero it has no background: white
// logo on the dark side and, on large screens, dark links over the light shape.
// Once the page scrolls it becomes a white bar.
export default function SiteNav() {
  const { t } = useLanguage()
  const scrolled = useScrolled()

  const pathname = usePathname()
  const link = scrolled
    ? "text-slate-600 hover:text-blue-700"
    : "text-white/80 hover:text-white lg:text-slate-600 lg:hover:text-blue-700"
  const current = scrolled ? "text-blue-700" : "text-white lg:text-blue-700"

  return (
    <div className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-5">
      <nav
        className={`mx-auto flex h-16 max-w-7xl items-center justify-between rounded-full pl-3 pr-2 transition-all duration-300 sm:pl-4 sm:pr-3 ${
          scrolled ? "bg-white/95 shadow-lg shadow-blue-900/10 ring-1 ring-slate-200/70 backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <Link href="/" className="flex items-center pl-1">
          {/* White wordmark over the dark hero, navy one on the white bar */}
          <Logo variant={scrolled ? "onLight" : "onDark"} className="h-9 w-auto sm:h-10" priority />
        </Link>

        <div className="flex items-center gap-1 sm:gap-3">
          {/* Over the hero (large screens) the links sit in a white pill, so they stay
              readable wherever the light shape's edge falls at that window width. */}
          <div
            className={`mr-2 hidden items-center gap-7 text-sm font-semibold md:flex ${
              scrolled ? "" : "lg:rounded-full lg:bg-white/85 lg:px-6 lg:py-2.5 lg:shadow-md lg:shadow-blue-900/10 lg:ring-1 lg:ring-white lg:backdrop-blur"
            }`}
          >
            {[
              { href: "/", label: t.home },
              { href: "/about", label: t.about },
              { href: "/contact", label: t.contact },
            ].map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={pathname === href ? current : `transition-colors ${link}`}
              >
                {label}
              </Link>
            ))}
          </div>
          <LanguageToggle variant={scrolled ? "light" : "hero"} />
          <Link
            href="/auth/signin"
            className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
              scrolled
                ? "bg-gradient-to-r from-[#2f6bff] to-[#1446c0] text-white shadow-md shadow-blue-600/25 hover:brightness-110"
                : "bg-white text-[#1446c0] hover:bg-cyan-50 lg:bg-[#0a1f5c] lg:text-white lg:shadow-md lg:shadow-blue-900/30 lg:hover:bg-[#1446c0]"
            }`}
          >
            {t.signIn}
          </Link>
        </div>
      </nav>
    </div>
  )
}
