// Forwards the browser's /api/v1/... calls to the OAN Campaigns API.
//
// The browser never talks to the backend. This server sends the signed-in user's own
// access token as `Authorization: Bearer`, so the backend checks that person's roles
// (maker, checker, viewer). Only the backend's campaign paths are forwarded, only the
// headers listed below go either way, and cookies never leave this server. State-changing
// calls must come from this portal's own pages (Origin check, against cross-site requests).
import { config } from "./config"
import { mockAnswer } from "./mock-api"

/** The first path segment after /api/v1 that may be forwarded. */
const ALLOWED_ROOTS = new Set([
  "campaigns",
  "campaign-templates",
  "campaign-areas",
  "campaign-sponsors",
  "campaign-messages",
  "campaign-notifications",
  "campaign-usage",
  "campaign-settings",
  "campaign-statistics",
])
const METHODS = new Set(["GET", "POST", "PATCH", "PUT", "DELETE"])
const SAFE_METHODS = new Set(["GET"])
const REQUEST_HEADERS = ["content-type", "accept", "accept-language", "idempotency-key", "x-request-id"]
const RESPONSE_HEADERS = ["content-type", "content-disposition", "x-request-id"]
// A segment of a record name: letters, digits, and the few signs record names use.
const SEGMENT = /^[\p{L}\p{N} ._,()-]{1,140}$/u

export type ForwardInput = {
  method: string
  /** Path segments after /api/v1, already decoded. */
  segments: string[]
  search: string
  headers: Headers
  body: ArrayBuffer | null
  token: string | null
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  })
}

function refuse(status: number, code: string, message: string): Response {
  return json(status, { status: "error", code, message, details: {} })
}

/** Same-origin check for state-changing calls: the Origin must be this portal's public URL. */
export function sameOrigin(headers: Headers, publicUrl: string): boolean {
  const origin = headers.get("origin")
  if (!origin) return false
  try {
    return new URL(origin).origin === new URL(publicUrl).origin
  } catch {
    return false
  }
}

export function validPath(segments: string[]): boolean {
  return segments.length > 0 && ALLOWED_ROOTS.has(segments[0]) && segments.every(s => SEGMENT.test(s))
}

export async function forward(input: ForwardInput): Promise<Response> {
  const method = input.method.toUpperCase()
  if (!METHODS.has(method)) return refuse(405, "METHOD_NOT_ALLOWED", "Method not allowed")
  if (!validPath(input.segments)) return refuse(404, "NOT_FOUND", "Not found")
  if (!SAFE_METHODS.has(method) && config.auth.enabled && !sameOrigin(input.headers, config.publicUrl)) {
    return refuse(403, "CROSS_SITE_REQUEST", "Request refused: it did not come from this portal")
  }

  if (config.campaignsApi.mock) return mockAnswer(method, input.segments, input.search)

  if (!input.token) return refuse(401, "AUTHENTICATION_ERROR", "Not signed in")

  const headers = new Headers()
  for (const name of REQUEST_HEADERS) {
    const value = input.headers.get(name)
    if (value) headers.set(name, value)
  }
  headers.set("authorization", `Bearer ${input.token}`)
  if (config.campaignsApi.siteName) headers.set("x-frappe-site-name", config.campaignsApi.siteName)

  const path = input.segments.map(encodeURIComponent).join("/")
  const url = `${config.campaignsApi.url}/api/v1/${path}${input.search}`
  let upstream: Response
  try {
    upstream = await fetch(url, {
      method,
      headers,
      body: SAFE_METHODS.has(method) ? undefined : input.body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(config.campaignsApi.timeoutMs),
    })
  } catch (error) {
    // The message names no token or person; the URL holds only the path.
    console.error(`[campaigns-api] ${method} /api/v1/${input.segments[0]} failed:`, error instanceof Error ? error.name : error)
    return refuse(502, "BAD_GATEWAY", "The campaigns service did not answer. Try again shortly.")
  }

  const out = new Headers({ "cache-control": "no-store" })
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) out.set(name, value)
  }
  return new Response(upstream.body, { status: upstream.status, headers: out })
}
