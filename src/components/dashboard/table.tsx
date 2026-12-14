"use client"

import { useState, type ReactNode } from "react"
import {
  ArrowPathIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, DocumentChartBarIcon, EyeIcon, FunnelIcon,
  MagnifyingGlassIcon, NoSymbolIcon, PencilSquareIcon, TrashIcon, XMarkIcon,
} from "@heroicons/react/24/outline"

// Toolbar (search + filters) and pagination footer shared by every dashboard table.

export const PAGE_SIZES = [10, 25, 50] as const

export interface Paged<T> {
  items: T[]
  page: number
  pageCount: number
  pageSize: number
  total: number
  setPage: (p: number) => void
  setPageSize: (n: number) => void
}

// Slices a list into pages. If the list shrinks (a filter changed), the page
// is clamped instead of showing an empty page.
export function usePaged<T>(all: T[], initialSize = 10): Paged<T> {
  const [page, setPage] = useState(1)
  const [pageSize, setSize] = useState(initialSize)
  const pageCount = Math.max(1, Math.ceil(all.length / pageSize))
  const current = Math.min(page, pageCount)
  return {
    items: all.slice((current - 1) * pageSize, current * pageSize),
    page: current,
    pageCount,
    pageSize,
    total: all.length,
    setPage,
    setPageSize: (n) => { setSize(n); setPage(1) },
  }
}

// Page numbers with gaps: 1 … 4 5 6 … 12
function pageList(page: number, count: number): (number | "gap")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1)
  const out: (number | "gap")[] = [1]
  const from = Math.max(2, page - 1), to = Math.min(count - 1, page + 1)
  if (from > 2) out.push("gap")
  for (let p = from; p <= to; p++) out.push(p)
  if (to < count - 1) out.push("gap")
  out.push(count)
  return out
}

export function TablePagination<T>({ paged, noun = "rows" }: { paged: Paged<T>; noun?: string }) {
  const { page, pageCount, pageSize, total, setPage, setPageSize } = paged
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(total, page * pageSize)
  const btn = "flex h-9 min-w-9 items-center justify-center rounded-xl px-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3 text-sm text-slate-500">
        <span>
          Showing <strong className="text-slate-900">{first}–{last}</strong> of <strong className="text-slate-900">{total}</strong> {noun}
        </span>
        <label className="hidden items-center gap-2 sm:flex">
          <span className="text-xs">Rows</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="min-h-0! rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700"
          >
            {[...new Set([pageSize, ...PAGE_SIZES])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <nav className="flex items-center gap-1" aria-label="Pages">
        <button type="button" className={`${btn} text-slate-600 hover:bg-white`} onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
        {pageList(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <span key={`gap-${i}`} className="px-1 text-slate-400">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={`${btn} ${p === page ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30" : "text-slate-600 hover:bg-white"}`}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className={`${btn} text-slate-600 hover:bg-white`} onClick={() => setPage(page + 1)} disabled={page >= pageCount} aria-label="Next page">
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      </nav>
    </div>
  )
}

export interface FilterOption { value: string; label: string }

// A pill-shaped select used for table filters. "" means "all".
export function FilterSelect({
  label, value, onChange, options, allLabel = "All",
}: { label: string; value: string; onChange: (v: string) => void; options: FilterOption[]; allLabel?: string }) {
  const active = value !== ""
  return (
    <label className={`relative inline-flex items-center gap-2 rounded-full py-1 pl-3.5 pr-1 text-xs font-semibold ring-1 transition ${active ? "bg-indigo-50 text-indigo-700 ring-indigo-200" : "bg-white text-slate-500 ring-slate-200"}`}>
      <FunnelIcon className="h-3.5 w-3.5" />
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-0! cursor-pointer rounded-full! border-0! bg-transparent! py-1 pl-1 pr-7 text-xs font-bold text-slate-800 shadow-none!"
      >
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

// Search box + filters + a "clear" link, shown at the top of a table card.
export function TableToolbar({
  search, onSearch, placeholder = "Search…", filters, onClear, right, title, count,
}: {
  search: string
  onSearch: (v: string) => void
  placeholder?: string
  filters?: ReactNode
  onClear?: () => void
  right?: ReactNode
  title?: ReactNode
  count?: number
}) {
  return (
    <div className="space-y-3 border-b border-slate-100 px-5 py-4">
      {(title || right) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 className="text-base font-extrabold tracking-tight text-slate-900">
              {title}
              {count !== undefined && <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">{count}</span>}
            </h2>
          )}
          {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="w-full py-2 pl-10 pr-3"
          />
        </div>
        {filters}
        {onClear && (
          <button type="button" onClick={onClear} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <XMarkIcon className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>
    </div>
  )
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-14! text-center text-sm text-slate-400">{children}</td>
    </tr>
  )
}

// ── Row actions ──────────────────────────────────────────────────────────────
// Colour-coded buttons for the Actions column: blue view, amber edit, red
// delete, green approve. Everyday actions are icons with a tooltip; decisions
// (approve, reject, suspend…) also show their name.

const ACTIONS = {
  view:       { icon: EyeIcon,              label: "View",        text: false, cls: "bg-sky-50 text-sky-600 ring-sky-100 hover:bg-sky-500 hover:text-white hover:ring-sky-500" },
  report:     { icon: DocumentChartBarIcon, label: "View report", text: true,  cls: "bg-indigo-50 text-indigo-600 ring-indigo-100 hover:bg-indigo-600 hover:text-white hover:ring-indigo-600" },
  edit:       { icon: PencilSquareIcon,     label: "Edit",        text: false, cls: "bg-amber-50 text-amber-600 ring-amber-100 hover:bg-amber-500 hover:text-white hover:ring-amber-500" },
  delete:     { icon: TrashIcon,            label: "Delete",      text: false, cls: "bg-rose-50 text-rose-600 ring-rose-100 hover:bg-rose-500 hover:text-white hover:ring-rose-500" },
  approve:    { icon: CheckIcon,            label: "Approve",     text: true,  cls: "bg-emerald-500 text-white ring-emerald-500 shadow-sm shadow-emerald-500/30 hover:bg-emerald-600" },
  reject:     { icon: XMarkIcon,            label: "Reject",      text: true,  cls: "bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-600 hover:text-white hover:ring-slate-600" },
  suspend:    { icon: NoSymbolIcon,         label: "Suspend",     text: true,  cls: "bg-orange-50 text-orange-600 ring-orange-100 hover:bg-orange-500 hover:text-white hover:ring-orange-500" },
  reactivate: { icon: ArrowPathIcon,        label: "Reactivate",  text: true,  cls: "bg-emerald-50 text-emerald-600 ring-emerald-100 hover:bg-emerald-500 hover:text-white hover:ring-emerald-500" },
} as const
export type RowActionKind = keyof typeof ACTIONS

export function RowAction({
  kind, onClick, label, disabled, busy,
}: { kind: RowActionKind; onClick: () => void; label?: string; disabled?: boolean; busy?: boolean }) {
  const a = ACTIONS[kind]
  const name = label ?? a.label
  const I = busy ? ArrowPathIcon : a.icon
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-label={name}
      className={`group/action relative inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-bold ring-1 transition disabled:cursor-not-allowed disabled:opacity-50 ${a.text ? "px-3" : "w-9"} ${a.cls}`}
    >
      <I className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
      {a.text && <span>{name}</span>}
      {!a.text && (
        <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg transition group-hover/action:opacity-100 group-focus-visible/action:opacity-100">
          {name}
        </span>
      )}
    </button>
  )
}

export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-1.5">{children}</div>
}
