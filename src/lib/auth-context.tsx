"use client"

// Replaces NextAuth on the client. useSession() keeps NextAuth's shape
// ({ data: { user }, status }) so the portal pages didn't need rewriting.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { SESSION_EVENT, loadSession, type AuthUser } from "./api"

type Status = "loading" | "authenticated" | "unauthenticated"

interface SessionValue {
  data:   { user: AuthUser } | null
  status: Status
}

const SessionContext = createContext<SessionValue>({ data: null, status: "loading" })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<SessionValue>({ data: null, status: "loading" })

  useEffect(() => {
    // Stored tokens only exist in the browser, so the first render is "loading".
    const sync = () => {
      const session = loadSession()
      setValue((prev) => {
        if (!session) return prev.status === "unauthenticated" ? prev : { data: null, status: "unauthenticated" }
        // A token refresh doesn't change the user: keep the same object so
        // effects that depend on the session don't run again.
        if (prev.data && JSON.stringify(prev.data.user) === JSON.stringify(session.user)) return prev
        return { data: { user: session.user }, status: "authenticated" }
      })
    }
    sync()
    window.addEventListener(SESSION_EVENT, sync)
    window.addEventListener("storage", sync) // sign-in/out in another tab
    return () => {
      window.removeEventListener(SESSION_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  return useContext(SessionContext)
}
