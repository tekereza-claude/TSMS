"use client"

import { useEffect, useMemo, useState, type ComponentType, type ReactNode, type SVGProps } from "react"
import {
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  BellIcon,
  ChatBubbleLeftRightIcon,
  ChevronDownIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline"
import LanguageToggle from "@/components/LanguageToggle"
import Logo from "@/components/site/Logo"
import { signOutToHome } from "@/lib/auth-client"
import CommandSearch, { type QuickAction } from "./CommandSearch"

export type { QuickAction }

// The layout every dashboard (super admin, school admin, teacher, parent)
// shares: a rounded blue sidebar whose current item "cuts into" the page,
// and a top bar with the language picker, shortcuts and the profile button.

export const DASH_BG = "#eef2fb"

type Icon = ComponentType<SVGProps<SVGSVGElement>>

export interface DashNavItem {
  id: string
  label: string
  icon: Icon
  badge?: number
}

interface Props {
  role: string // "School admin", shown under the logo and the user's name
  nav: readonly DashNavItem[]
  active: string
  onNavigate: (id: string) => void
  title: string
  subtitle?: ReactNode
  user: { name: string; picture?: string }
  onProfileClick?: () => void
  sidebarExtra?: ReactNode // e.g. the parent's child picker
  topbarExtra?: ReactNode // e.g. the school's current-term picker
  notifications?: { count: number; onClick: () => void }
  messages?: { unread: boolean; onClick: () => void }
  actions?: QuickAction[] // page-specific quick actions and records for the header search
  children: ReactNode
}

export function Avatar({ name, picture, className = "h-10 w-10 text-sm" }: { name: string; picture?: string; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?"
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 bg-cover bg-center font-bold text-white ${className}`}
      style={picture ? { backgroundImage: `url(${picture})` } : undefined}
      aria-hidden="true"
    >
      {!picture && initials}
    </span>
  )
}

function IconButton({ label, onClick, icon: I, dot, count }: { label: string; onClick: () => void; icon: Icon; dot?: boolean; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={count ? `${label} (${count} unread)` : label}
      className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm ring-1 ring-slate-900/5 transition hover:text-indigo-600"
    >
      <I className="h-5 w-5" />
      {count ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      ) : dot ? (
        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
      ) : null}
    </button>
  )
}

export default function DashboardShell({
  role, nav, active, onNavigate, title, subtitle, user, onProfileClick,
  sidebarExtra, topbarExtra, notifications, messages, actions = [], children,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false) // phones: search row under the bar

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menuOpen])

  const go = (id: string) => {
    onNavigate(id)
    setMenuOpen(false)
    window.scrollTo({ top: 0 })
  }

  // Every page of the dashboard, then the page's own actions, then account actions.
  const allActions = useMemo<QuickAction[]>(() => [
    ...nav.map((n) => ({
      id: `page-${n.id}`, label: n.label, group: "Pages", icon: n.icon,
      hint: n.badge ? `${n.badge} new` : undefined, run: () => go(n.id),
    })),
    ...actions,
    ...(onProfileClick ? [{ id: "account-profile", label: "My profile", group: "Account", icon: UserCircleIcon, hint: "Photo, email and password", keywords: "account settings password photo email", run: onProfileClick }] : []),
    { id: "account-logout", label: "Log out", group: "Account", icon: ArrowRightOnRectangleIcon, keywords: "sign out exit", run: () => signOutToHome() },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [nav, actions, onProfileClick])

  return (
    <div className="landing dash-shell min-h-screen text-slate-900" style={{ background: DASH_BG }}>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm transition-opacity lg:hidden ${menuOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      {/* ── Sidebar ── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col overflow-hidden rounded-r-[2.5rem] bg-gradient-to-b from-[#1d5aa8] via-[#144b94] to-[#0e3872] text-white shadow-[12px_0_40px_-20px_rgba(20,75,148,0.6)] transition-transform duration-300 lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}
        aria-label="Dashboard"
      >
        {/* Soft decoration */}
        <span className="pointer-events-none absolute -left-16 top-1/3 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        <span className="pointer-events-none absolute -bottom-20 -right-10 h-56 w-56 rounded-full bg-indigo-900/30 blur-2xl" aria-hidden="true" />

        <div className="relative flex items-center justify-between px-7 pb-2 pt-7">
          <div>
            <Logo variant="onDark" className="h-9 w-auto" />
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-100/80">{role}</p>
          </div>
          <button type="button" onClick={() => setMenuOpen(false)} className="rounded-full p-1.5 text-white/80 hover:bg-white/10 lg:hidden" aria-label="Close menu">
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        {sidebarExtra && <div className="relative px-5 pt-4">{sidebarExtra}</div>}

        <nav className="relative flex-1 space-y-1 overflow-y-auto py-5 pl-5">
          {nav.map((item) => {
            const current = item.id === active
            const I = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                aria-current={current ? "page" : undefined}
                className={`group relative mr-5 flex w-[calc(100%-1.25rem)] items-center gap-3 rounded-full py-3 pl-5 pr-6 lg:mr-0 lg:w-full lg:rounded-r-none text-left text-sm font-semibold transition-colors ${
                  current ? "text-indigo-700" : "text-indigo-50/90 hover:bg-white/10 hover:text-white"
                }`}
                style={current ? { background: DASH_BG } : undefined}
              >
                {/* Inverted corners so the current item flows into the page */}
                {current && (
                  <>
                    <span className="pointer-events-none absolute -top-5 right-0 hidden h-5 w-5 lg:block rounded-br-[1.25rem]" style={{ boxShadow: `6px 6px 0 6px ${DASH_BG}` }} aria-hidden="true" />
                    <span className="pointer-events-none absolute -bottom-5 right-0 hidden h-5 w-5 lg:block rounded-tr-[1.25rem]" style={{ boxShadow: `6px -6px 0 6px ${DASH_BG}` }} aria-hidden="true" />
                  </>
                )}
                <span className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${current ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30" : "bg-white/10"}`}>
                  <I className="h-[18px] w-[18px]" />
                </span>
                <span className="flex-1 truncate">{item.label}</span>
                {!!item.badge && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${current ? "bg-indigo-600 text-white" : "bg-white text-indigo-700"}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="relative p-5">
          <button
            type="button"
            onClick={() => signOutToHome()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/20"
          >
            <ArrowRightOnRectangleIcon className="h-5 w-5" />
            Log out
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="lg:pl-[17rem]">
        <header className="sticky top-0 z-30 border-b border-slate-900/5 backdrop-blur-md" style={{ background: `${DASH_BG}d9` }}>
          <div className="mx-auto flex max-w-[90rem] items-center gap-3 px-4 py-3 sm:px-6 lg:px-10 lg:py-4">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm ring-1 ring-slate-900/5 lg:hidden"
              aria-label="Open menu"
            >
              <Bars3Icon className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1 lg:max-w-[16rem] lg:flex-none xl:max-w-xs">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">{title}</h1>
              {subtitle && <p className="truncate text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
            </div>

            <div className="hidden flex-1 justify-center px-2 lg:flex">
              <div className="w-full max-w-md"><CommandSearch actions={allActions} /></div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setSearchOpen((o) => !o)}
                aria-label="Search"
                aria-expanded={searchOpen}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm ring-1 ring-slate-900/5 lg:hidden"
              >
                <MagnifyingGlassIcon className="h-5 w-5" />
              </button>
              {topbarExtra && <div className="hidden xl:block">{topbarExtra}</div>}
              <div className="hidden sm:block"><LanguageToggle /></div>
              {messages && <IconButton label="Messages" icon={ChatBubbleLeftRightIcon} onClick={messages.onClick} dot={messages.unread} />}
              {notifications && <IconButton label="Notifications" icon={BellIcon} onClick={notifications.onClick} count={notifications.count} />}
              <button
                type="button"
                onClick={onProfileClick}
                disabled={!onProfileClick}
                className="flex items-center gap-2.5 rounded-full bg-white py-1 pl-1 pr-1 shadow-sm ring-1 ring-slate-900/5 transition enabled:hover:ring-indigo-200 sm:pr-3"
                title="My profile"
              >
                <Avatar name={user.name} picture={user.picture} className="h-9 w-9 text-xs" />
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block max-w-[9rem] truncate text-sm font-bold text-slate-900">{user.name}</span>
                  <span className="block text-[11px] text-slate-500">{role}</span>
                </span>
                {onProfileClick && <ChevronDownIcon className="hidden h-4 w-4 text-slate-400 sm:block" />}
              </button>
            </div>
          </div>
          {searchOpen && (
            <div className="px-4 pb-3 sm:px-6 lg:hidden">
              <CommandSearch actions={allActions} autoFocus onDone={() => setSearchOpen(false)} />
            </div>
          )}
          {topbarExtra && <div className="px-4 pb-3 sm:px-6 lg:px-10 xl:hidden">{topbarExtra}</div>}
        </header>

        <main className="dash-main mx-auto max-w-[90rem] px-4 pb-12 pt-6 sm:px-6 lg:px-10">{children}</main>
      </div>
    </div>
  )
}
