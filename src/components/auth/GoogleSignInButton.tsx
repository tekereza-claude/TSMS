"use client"

import { useEffect, useRef, useState } from "react"
import { useLanguage } from "@/lib/i18n/LanguageContext"

// "Sign in with Google" through Google Identity Services. Google renders its own
// button and hands us an ID token (`credential`), which the API verifies.
// Set NEXT_PUBLIC_GOOGLE_CLIENT_ID (same value as the API's GOOGLE_CLIENT_ID)
// to turn it on; without it a look-alike button explains that it is not set up.

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
const SCRIPT_ID = "google-identity-services"

type GoogleId = {
  initialize(options: { client_id: string; callback: (response: { credential: string }) => void }): void
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

function loadScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  return new Promise((resolve, reject) => {
    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null
    if (!script) {
      script = document.createElement("script")
      script.id = SCRIPT_ID
      script.src = "https://accounts.google.com/gsi/client"
      script.async = true
      document.head.appendChild(script)
    }
    script.addEventListener("load", () => resolve(), { once: true })
    script.addEventListener("error", () => reject(new Error("Could not load Google sign-in")), { once: true })
  })
}

export default function GoogleSignInButton({
  onCredential,
  onError,
}: {
  onCredential: (credential: string) => void
  onError: (message: string) => void
}) {
  const { t, locale } = useLanguage()
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  // Keep the latest callback without re-initialising Google on every render.
  const callback = useRef(onCredential)
  useEffect(() => {
    callback.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!CLIENT_ID) return
    let cancelled = false

    loadScript()
      .then(() => {
        const el = container.current
        const gis = window.google?.accounts.id
        if (cancelled || !el || !gis) return
        gis.initialize({ client_id: CLIENT_ID, callback: (r) => callback.current(r.credential) })
        el.innerHTML = ""
        gis.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          logo_alignment: "center",
          width: Math.min(400, el.offsetWidth || 400),
          locale,
        })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [locale])

  if (CLIENT_ID && !failed) {
    return <div ref={container} className="flex h-11 w-full justify-center" />
  }

  return (
    <button
      type="button"
      onClick={() => onError(failed ? t.googleSignInFailed : t.googleNotConfigured)}
      className="flex w-full items-center justify-center gap-3 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50"
    >
      <GoogleLogo />
      {t.continueWithGoogle}
    </button>
  )
}

function GoogleLogo() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="h-5 w-5">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
