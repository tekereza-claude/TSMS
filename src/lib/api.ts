// Client for the TSMS REST API (the Express backend in /backend).
//
// apiFetch works like fetch(): it returns the Response, so callers keep using
// res.ok / res.json(). On top of fetch it:
//   - prefixes the API base URL and /api/v1  (apiFetch("/schools") → …/api/v1/schools)
//   - sends the access token as `Authorization: Bearer …`
//   - on a 401, exchanges the refresh token for new tokens once and retries
//   - if the session can't be refreshed, clears it and tells AuthProvider

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "")

export type UserRole = "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "PARENT"

export interface AuthUser {
  id:        string
  name:      string
  email:     string
  role:      UserRole
  schoolId?: string
}

export interface StoredSession {
  accessToken:  string
  refreshToken: string
  user:         AuthUser
}

const STORAGE_KEY = "tsms.session"
export const SESSION_EVENT = "tsms:session"

// ─── Session storage ─────────────────────────────────────────────────────────

export function loadSession(): StoredSession | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as StoredSession) : null
  } catch {
    return null
  }
}

export function saveSession(session: StoredSession | null) {
  if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  else window.localStorage.removeItem(STORAGE_KEY)
  // AuthProvider (and other tabs, via the storage event) pick the change up.
  window.dispatchEvent(new Event(SESSION_EVENT))
}

// ─── Token refresh ───────────────────────────────────────────────────────────

let refreshing: Promise<boolean> | null = null

// Gets a new token pair. Concurrent 401s share one refresh request, because a
// refresh token can only be used once.
function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      const current = loadSession()
      if (!current) return false
      try {
        const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ refreshToken: current.refreshToken }),
        })
        if (!res.ok) {
          // Another tab may have refreshed with the same token a moment ago.
          const latest = loadSession()
          if (latest && latest.refreshToken !== current.refreshToken) return true
          saveSession(null)
          return false
        }
        const data = (await res.json()) as StoredSession
        saveSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user })
        return true
      } catch {
        return false // network error: keep the session, the next call can retry
      }
    })().finally(() => {
      refreshing = null
    })
  }
  return refreshing
}

// ─── Requests ────────────────────────────────────────────────────────────────

function withAuth(init: RequestInit, token?: string): RequestInit {
  const headers = new Headers(init.headers)
  if (token) headers.set("Authorization", `Bearer ${token}`)
  return { ...init, headers }
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = `${API_URL}/api/v1${path.startsWith("/") ? path : `/${path}`}`

  const session = loadSession()
  const res = await fetch(url, withAuth(init, session?.accessToken))
  if (res.status !== 401 || !session) return res

  // Access token expired: refresh once and retry with the new one.
  if (!(await refreshSession())) return res
  return fetch(url, withAuth(init, loadSession()?.accessToken))
}

// JSON body helper: apiJson("/classes", "POST", { name, grade }).
export function apiJson(path: string, method: string, body: unknown): Promise<Response> {
  return apiFetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  })
}

// ─── Login / logout ──────────────────────────────────────────────────────────

export class LoginError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message)
  }
}

async function startSession(path: string, body: unknown): Promise<AuthUser> {
  const res = await fetch(`${API_URL}/api/v1${path}`, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new LoginError(data.error ?? "Sign-in failed", res.status)

  saveSession({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user })
  return data.user as AuthUser
}

export function login(email: string, password: string): Promise<AuthUser> {
  return startSession("/auth/login", { email, password })
}

// `credential` is the ID token Google Identity Services hands to the page.
// The API only signs in an existing account with the same verified email.
export function loginWithGoogle(credential: string): Promise<AuthUser> {
  return startSession("/auth/google", { credential })
}

export async function logout() {
  const session = loadSession()
  saveSession(null)
  if (session) {
    // Revoke the refresh token on the server; signing out locally doesn't wait for it.
    fetch(`${API_URL}/api/v1/auth/logout`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ refreshToken: session.refreshToken }),
    }).catch(() => {})
  }
}

export const homeForRole: Record<UserRole, string> = {
  SUPER_ADMIN:  "/super-admin",
  SCHOOL_ADMIN: "/school-admin",
  TEACHER:      "/teacher",
  PARENT:       "/parent",
}
