"use client"

import { useState, useRef, useEffect } from "react"
import { ChevronDownIcon, GlobeAltIcon } from "@heroicons/react/24/outline"
import { useLanguage } from "@/lib/i18n/LanguageContext"
import { localeNames, Locale } from "@/lib/i18n/translations"

const locales: Locale[] = ["en", "sw", "rw"]

// "light": dark text for light backgrounds. "dark": white text for dark backgrounds.
// "hero": white on small screens, dark from the lg breakpoint (the landing hero is
// dark on phones but has a light area behind the navigation on large screens).
const VARIANTS = {
  light: { button: "text-gray-700 hover:bg-gray-100", globe: "text-gray-500", chevron: "text-gray-400" },
  dark:  { button: "text-white/90 hover:bg-white/10", globe: "text-white/70", chevron: "text-white/60" },
  hero:  {
    button:  "text-white/90 hover:bg-white/10 lg:text-slate-700 lg:hover:bg-slate-100",
    globe:   "text-white/70 lg:text-slate-500",
    chevron: "text-white/60 lg:text-slate-400",
  },
} as const

export default function LanguageToggle({ variant = "light" }: { variant?: keyof typeof VARIANTS }) {
  const styles = VARIANTS[variant]
  const { locale, setLocale } = useLanguage()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handle)
    return () => document.removeEventListener("mousedown", handle)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${styles.button}`}
      >
        <GlobeAltIcon className={`h-4 w-4 ${styles.globe}`} />
        {localeNames[locale]}
        <ChevronDownIcon className={`h-3.5 w-3.5 transition-transform ${styles.chevron} ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-40 rounded-lg border border-gray-200 bg-white shadow-lg z-50 overflow-hidden">
          {locales.map((l) => (
            <button
              key={l}
              onClick={() => { setLocale(l); setOpen(false) }}
              className={`w-full px-4 py-2.5 text-left text-sm transition-colors ${
                locale === l
                  ? "bg-blue-50 text-blue-600 font-medium"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              {localeNames[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
