"use client"

import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type SVGProps } from "react"
import { ArrowTurnDownLeftIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline"

// Header search: type to find a page, a quick action ("Add student") or a
// record ("Kevin Niyonzima"), then click it or press Enter.

export interface QuickAction {
  id: string
  label: string
  group: string // "Pages", "Quick actions", "Students"…
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  hint?: string // short grey text on the right
  keywords?: string
  suggested?: boolean // shown before anything is typed
  run: () => void
}

const MAX_RESULTS = 40

function matches(a: QuickAction, words: string[]) {
  const hay = `${a.label} ${a.group} ${a.keywords ?? ""} ${a.hint ?? ""}`.toLowerCase()
  return words.every((w) => hay.includes(w))
}

export default function CommandSearch({ actions, autoFocus, onDone }: { actions: QuickAction[]; autoFocus?: boolean; onDone?: () => void }) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const list = words.length
      ? actions.filter((a) => matches(a, words))
      : [...actions.filter((a) => a.suggested), ...actions.filter((a) => !a.suggested && a.group === "Pages")]
    return list.slice(0, MAX_RESULTS)
  }, [actions, query])

  // Group in the order groups first appear.
  const groups = useMemo(() => {
    const map = new Map<string, { action: QuickAction; index: number }[]>()
    results.forEach((action, index) => {
      const key = !query && action.suggested ? "Suggested" : action.group
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push({ action, index })
    })
    return [...map.entries()]
  }, [results, query])

  // Ctrl/Cmd + K focuses the search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        input.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [open])

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [active, listId])

  function run(a: QuickAction) {
    a.run()
    setQuery("")
    setOpen(false)
    setActive(0)
    input.current?.blur()
    onDone?.()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => Math.min(results.length - 1, i + 1)) }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === "Enter") { e.preventDefault(); const a = results[active]; if (a) run(a) }
    else if (e.key === "Escape") { setOpen(false); input.current?.blur(); onDone?.() }
  }

  const showList = open && (results.length > 0 || query !== "")

  return (
    <div ref={box} className="relative w-full">
      <MagnifyingGlassIcon className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
      <input
        ref={input}
        type="search"
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search pages, actions, people…"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        aria-label="Search pages, actions and people"
        className="h-11 w-full rounded-full border-0 bg-white pl-11 pr-16 text-sm text-slate-900 shadow-sm ring-1 ring-slate-900/5 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-400 sm:block">
        Ctrl K
      </kbd>

      {showList && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-20px_rgba(12,40,82,0.4)] ring-1 ring-slate-900/5 motion-safe:animate-pop">
          <ul id={listId} role="listbox" className="max-h-[min(26rem,65vh)] overflow-y-auto p-2">
            {results.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-slate-400">No results for “{query}”.</li>
            )}
            {groups.map(([group, items]) => (
              <li key={group} role="presentation">
                <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{group}</p>
                <ul role="presentation">
                  {items.map(({ action: a, index }) => {
                    const I = a.icon ?? MagnifyingGlassIcon
                    const current = index === active
                    return (
                      <li
                        key={a.id}
                        id={`${listId}-${index}`}
                        role="option"
                        aria-selected={current}
                        onMouseEnter={() => setActive(index)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(a)}
                        className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 ${current ? "bg-indigo-50" : ""}`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${current ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                          <I className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-bold ${current ? "text-indigo-700" : "text-slate-800"}`}>{a.label}</span>
                          {a.hint && <span className="block truncate text-xs text-slate-400">{a.hint}</span>}
                        </span>
                        {current && <ArrowTurnDownLeftIcon className="h-4 w-4 shrink-0 text-indigo-400" />}
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-4 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400">
            <span><kbd className="font-bold">↑ ↓</kbd> to move</span>
            <span><kbd className="font-bold">Enter</kbd> to open</span>
            <span><kbd className="font-bold">Esc</kbd> to close</span>
          </div>
        </div>
      )}
    </div>
  )
}
