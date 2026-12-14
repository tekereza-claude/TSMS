"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import {
  CameraIcon, CheckCircleIcon, EnvelopeIcon, ExclamationCircleIcon, EyeIcon, EyeSlashIcon,
  KeyIcon, ShieldCheckIcon, TrashIcon,
} from "@heroicons/react/24/outline"
import { apiFetch, login } from "@/lib/api"
import Drawer from "./Drawer"
import { Avatar } from "./DashboardShell"

// "My profile" for every role: photo, sign-in email and password, all saved
// through PATCH /users/me. Changing the email or password needs the current
// password; a new password signs out other devices, so this one signs back in.

const MAX_PHOTO_BYTES = 2_500_000

type Notice = { kind: "ok" | "error"; text: string } | null

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null
  const ok = notice.kind === "ok"
  const I = ok ? CheckCircleIcon : ExclamationCircleIcon
  return (
    <p role={ok ? "status" : "alert"} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
      <I className="mt-0.5 h-4 w-4 shrink-0" />
      {notice.text}
    </p>
  )
}

function Section({ icon: I, title, text, children }: { icon: typeof KeyIcon; title: string; text: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-[0_6px_24px_-16px_rgba(20,75,148,0.3)]">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <I className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{text}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function PasswordInput({ id, label, value, onChange, autoComplete, hint }: {
  id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string
}) {
  const [shown, setShown] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block">{label}</label>
      <div className="relative">
        <input id={id} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} className="w-full py-2.5 pl-3.5 pr-11" />
        <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide password" : "Show password"}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700">
          {shown ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

function strength(pw: string) {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return Math.min(4, score)
}
const STRENGTH = [
  { label: "Too short", bar: "bg-rose-400" },
  { label: "Weak", bar: "bg-rose-400" },
  { label: "Fair", bar: "bg-amber-400" },
  { label: "Good", bar: "bg-emerald-400" },
  { label: "Strong", bar: "bg-emerald-500" },
]

const submitBtn = "rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"

export default function ProfileDrawer({
  name, role, picture, onPictureChange, onClose, details,
}: {
  name: string
  role: string
  picture?: string
  onPictureChange: (dataUrl: string) => void
  onClose: () => void
  details?: { label: string; value: ReactNode }[] // e.g. school, class
}) {
  const [email, setEmail] = useState("")
  const [loaded, setLoaded] = useState(false)

  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoNotice, setPhotoNotice] = useState<Notice>(null)

  const [newEmail, setNewEmail] = useState("")
  const [emailPassword, setEmailPassword] = useState("")
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailNotice, setEmailNotice] = useState<Notice>(null)

  const [currentPw, setCurrentPw] = useState("")
  const [newPw, setNewPw] = useState("")
  const [confirmPw, setConfirmPw] = useState("")
  const [pwBusy, setPwBusy] = useState(false)
  const [pwNotice, setPwNotice] = useState<Notice>(null)

  useEffect(() => {
    let cancelled = false
    apiFetch("/users/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((u) => {
        if (cancelled || !u) return
        setEmail(u.email ?? "")
        setNewEmail(u.email ?? "")
      })
      .finally(() => !cancelled && setLoaded(true))
    return () => { cancelled = true }
  }, [])

  async function patchMe(body: Record<string, unknown>) {
    const res = await apiFetch("/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "Could not save your changes")
    return data
  }

  async function savePhoto(dataUrl: string) {
    setPhotoBusy(true)
    setPhotoNotice(null)
    try {
      await patchMe({ profilePicture: dataUrl || null })
      onPictureChange(dataUrl)
      setPhotoNotice({ kind: "ok", text: dataUrl ? "Photo updated." : "Photo removed." })
    } catch (e) {
      setPhotoNotice({ kind: "error", text: e instanceof Error ? e.message : "Could not save the photo" })
    } finally {
      setPhotoBusy(false)
    }
  }

  function pickPhoto(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) return setPhotoNotice({ kind: "error", text: "Choose an image file." })
    if (file.size > MAX_PHOTO_BYTES) return setPhotoNotice({ kind: "error", text: "That photo is too large. Choose one under 2.5 MB." })
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === "string" && savePhoto(reader.result)
    reader.readAsDataURL(file)
  }

  async function saveEmail(e: FormEvent) {
    e.preventDefault()
    setEmailNotice(null)
    const next = newEmail.trim().toLowerCase()
    if (!next || next === email.toLowerCase()) return setEmailNotice({ kind: "error", text: "Enter a different email address." })
    if (!emailPassword) return setEmailNotice({ kind: "error", text: "Enter your current password to confirm." })
    setEmailBusy(true)
    try {
      const data = await patchMe({ email: next, currentPassword: emailPassword })
      setEmail(data.email)
      setNewEmail(data.email)
      setEmailPassword("")
      setEmailNotice({ kind: "ok", text: "Your sign-in email has been changed." })
    } catch (err) {
      setEmailNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not change the email" })
    } finally {
      setEmailBusy(false)
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault()
    setPwNotice(null)
    if (!currentPw) return setPwNotice({ kind: "error", text: "Enter your current password." })
    if (newPw.length < 8) return setPwNotice({ kind: "error", text: "The new password must be at least 8 characters." })
    if (newPw !== confirmPw) return setPwNotice({ kind: "error", text: "The new passwords do not match." })
    setPwBusy(true)
    try {
      await patchMe({ currentPassword: currentPw, newPassword: newPw })
      // Changing the password ends every session, this one included: sign back in.
      await login(email, newPw).catch(() => {})
      setCurrentPw(""); setNewPw(""); setConfirmPw("")
      setPwNotice({ kind: "ok", text: "Password changed. Other devices have been signed out." })
    } catch (err) {
      setPwNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not change the password" })
    } finally {
      setPwBusy(false)
    }
  }

  const s = strength(newPw)

  return (
    <Drawer title="My profile" subtitle="Your photo and sign-in details" onClose={onClose}>
      <div className="space-y-5">
        {/* Identity card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#5b6cf2] via-[#4b5ce6] to-[#3644c9] p-6 text-white">
          <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-indigo-900/20" aria-hidden="true" />
          <div className="relative flex items-center gap-5">
            <div className="relative">
              <Avatar name={name} picture={picture} className="h-20 w-20 text-2xl ring-4 ring-white/30" />
              <label className={`absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-indigo-600 shadow-lg transition hover:scale-105 ${photoBusy ? "pointer-events-none opacity-60" : ""}`}
                title="Change photo">
                <CameraIcon className="h-4 w-4" />
                <span className="sr-only">Change photo</span>
                <input type="file" accept="image/*" className="hidden" disabled={photoBusy} onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = "" }} />
              </label>
            </div>
            <div className="min-w-0">
              <p className="truncate text-xl font-extrabold">{name}</p>
              <p className="truncate text-sm text-indigo-100">{loaded ? email || "—" : "Loading…"}</p>
              <span className="mt-2 inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ring-white/20">{role}</span>
            </div>
          </div>
          {details && details.length > 0 && (
            <dl className="relative mt-5 grid grid-cols-2 gap-3">
              {details.map((d) => (
                <div key={d.label} className="rounded-2xl bg-white/10 px-3.5 py-2.5 ring-1 ring-white/15">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-indigo-100/80">{d.label}</dt>
                  <dd className="truncate text-sm font-bold">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <Section icon={CameraIcon} title="Profile photo" text="Shown in the top bar and to your school. JPG or PNG, under 2.5 MB.">
          <div className="flex flex-wrap items-center gap-3">
            <label className={`${submitBtn} cursor-pointer ${photoBusy ? "pointer-events-none opacity-50" : ""}`}>
              {photoBusy ? "Saving…" : picture ? "Upload a new photo" : "Upload a photo"}
              <input type="file" accept="image/*" className="hidden" disabled={photoBusy} onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = "" }} />
            </label>
            {picture && (
              <button type="button" onClick={() => savePhoto("")} disabled={photoBusy}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50">
                <TrashIcon className="h-4 w-4" /> Remove
              </button>
            )}
          </div>
          <div className="mt-3"><NoticeLine notice={photoNotice} /></div>
        </Section>

        <Section icon={EnvelopeIcon} title="Sign-in email" text="The address you use to sign in and receive messages.">
          <form onSubmit={saveEmail} className="space-y-3">
            <div>
              <label htmlFor="profile-email" className="mb-1.5 block">Email address</label>
              <input id="profile-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} autoComplete="email" className="w-full px-3.5 py-2.5" />
            </div>
            <PasswordInput id="profile-email-pw" label="Current password" value={emailPassword} onChange={setEmailPassword} autoComplete="current-password" />
            <NoticeLine notice={emailNotice} />
            <div className="flex justify-end">
              <button type="submit" disabled={emailBusy || !loaded} className={submitBtn}>{emailBusy ? "Saving…" : "Change email"}</button>
            </div>
          </form>
        </Section>

        <Section icon={KeyIcon} title="Password" text="Use at least 8 characters. Changing it signs out your other devices.">
          <form onSubmit={savePassword} className="space-y-3">
            <PasswordInput id="profile-pw-current" label="Current password" value={currentPw} onChange={setCurrentPw} autoComplete="current-password" />
            <div>
              <PasswordInput id="profile-pw-new" label="New password" value={newPw} onChange={setNewPw} autoComplete="new-password" />
              {newPw && (
                <div className="mt-2 flex items-center gap-2" aria-live="polite">
                  <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < s ? STRENGTH[s].bar : "bg-slate-200"}`} />)}
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{STRENGTH[s].label}</span>
                </div>
              )}
            </div>
            <PasswordInput id="profile-pw-confirm" label="Confirm new password" value={confirmPw} onChange={setConfirmPw} autoComplete="new-password" />
            <NoticeLine notice={pwNotice} />
            <div className="flex justify-end">
              <button type="submit" disabled={pwBusy || !loaded} className={submitBtn}>{pwBusy ? "Saving…" : "Change password"}</button>
            </div>
          </form>
        </Section>

        <p className="flex items-center justify-center gap-1.5 pb-2 text-xs text-slate-400">
          <ShieldCheckIcon className="h-4 w-4" /> Your password is never shown to anyone, including your school.
        </p>
      </div>
    </Drawer>
  )
}
