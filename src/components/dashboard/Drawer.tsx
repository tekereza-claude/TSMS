"use client"

import { useEffect, useId, useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { XMarkIcon } from "@heroicons/react/24/outline"

// Every dashboard pop-up: a full-height panel that slides in from the right.
// Closes on Escape, on the backdrop and on the close button; the page behind
// it stops scrolling while it is open.

const SIZES = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" } as const

export default function Drawer({
  title, subtitle, onClose, children, size = "md", footer,
}: {
  title: ReactNode
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  size?: keyof typeof SIZES
  footer?: ReactNode
}) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current() }
    document.addEventListener("keydown", onKey)
    const { overflow } = document.body.style
    document.body.style.overflow = "hidden"
    // Focus the first field, or the panel itself.
    const first = panel.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]):not([disabled]), select, textarea")
    ;(first ?? panel.current)?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div className="landing fixed inset-0 z-[70] flex justify-end">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm motion-safe:animate-[fadeIn_0.2s_ease-out]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`dash-main relative flex h-full w-full ${SIZES[size]} flex-col bg-white shadow-[-20px_0_60px_-20px_rgba(12,40,82,0.35)] outline-none motion-safe:animate-drawer sm:rounded-l-[2rem]`}
      >
        <header className="flex items-start gap-4 border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-extrabold tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
            aria-label="Close"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </header>
        <div className="drawer-body flex-1 overflow-y-auto px-6 py-6 sm:px-8">{children}</div>
        {footer && <footer className="flex justify-end gap-3 border-t border-slate-100 bg-white px-6 py-4 sm:px-8">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}
