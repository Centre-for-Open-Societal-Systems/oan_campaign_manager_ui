// Who is asking, and may they use this portal?
//
// Login is delegated to the backend's oan_auth_service. After IAM sets its session
// cookies (X-Access-Token, X-Session-Id, ...) on the registry's cookie domain, the
// browser sends them here too. This module asks the backend (GET /api/v1/auth/me)
// whether the token is valid and what Frappe roles it carries.
import { createHash } from "node:crypto"
import { LRUCache } from "lru-cache"
import { CAMPAIGN_ROLES, config, type CampaignRole } from "../config"
import { backendHeaders } from "./login-provider"

/** Set when a sign-in starts, for two minutes: a 401 right after it means no access, not an expired session. */
export const LOGIN_ATTEMPT_COOKIE = "oan_login_attempt"

export const SESSION_COOKIES = ["X-Access-Token", "X-ID-Token", "X-Session-Id", "X-CSRF-Token"] as const

export interface SessionUser {
  name: string
  sub: string
  roles: CampaignRole[]
}

export type SessionCheck =
  | { kind: "ok"; user: SessionUser }
  | { kind: "forbidden"; user: SessionUser }
  | { kind: "anonymous" }
  | { kind: "unavailable"; message: string }

type CookieReader = { get(name: string): { value: string } | undefined }

const cache = new LRUCache<string, SessionCheck>({ max: 2000, ttl: config.auth.sessionTtlMs })

/** Synthetic user when AUTH_ENABLED=false (local UI work only). */
const DEV_USER: SessionUser = { name: "Auth disabled", sub: "dev", roles: ["Campaign Manager"] }

/** The campaign roles among a user's client roles, in a fixed order. */
export function campaignRoles(clientRoles: string[] | undefined): CampaignRole[] {
  const held = new Set(clientRoles ?? [])
  return CAMPAIGN_ROLES.filter(role => held.has(role))
}

export async function checkSession(cookies: CookieReader): Promise<SessionCheck> {
  if (!config.auth.enabled) return { kind: "ok", user: DEV_USER }

  const access = cookies.get("X-Access-Token")?.value
  if (!access) return { kind: "anonymous" }

  const sessionId = cookies.get("X-Session-Id")?.value ?? ""
  const key = `${sessionId}:${createHash("sha256").update(access).digest("hex").slice(0, 32)}`
  const cached = cache.get(key)
  if (cached) return cached

  const cookieHeader = SESSION_COOKIES.flatMap(name => {
    const value = cookies.get(name)?.value
    return value ? [`${name}=${value}`] : []
  }).join("; ")

  let res: Response
  try {
    res = await fetch(`${config.campaignsApi.url}/api/v1/auth/me`, {
      headers: backendHeaders({ Authorization: `Bearer ${access}`, Cookie: cookieHeader }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    })
  } catch (error) {
    return { kind: "unavailable", message: error instanceof Error ? error.message : String(error) }
  }

  // An expired or revoked session is not cached: the next request may carry refreshed cookies.
  if (res.status === 401 || res.status === 403) return { kind: "anonymous" }
  if (!res.ok) return { kind: "unavailable", message: `auth/me returned HTTP ${res.status}` }

  const payload = (await res.json()) as {
    data?: {
      user?: string
      first_name?: string | null
      last_name?: string | null
      roles?: string[]
    }
  }
  const profile = payload.data ?? {}
  const roles = campaignRoles(profile.roles)
  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim()
  const user: SessionUser = { name: fullName || profile.user || "Staff user", sub: profile.user || "", roles }
  const result: SessionCheck = roles.length ? { kind: "ok", user } : { kind: "forbidden", user }
  cache.set(key, result)
  return result
}

/** The access token the portal's server forwards to the OAN Campaigns API. */
export function accessToken(cookies: CookieReader): string | null {
  return cookies.get("X-Access-Token")?.value || null
}

/** A same-origin path to return to after login; anything else falls back to "/". */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/"
  return value
}
