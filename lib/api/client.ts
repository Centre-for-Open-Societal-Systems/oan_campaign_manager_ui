// Typed calls from the browser to this portal's /api/v1 (forwarded to the backend).
// Paths and shapes come from the backend's OpenAPI spec (lib/api/schema.d.ts, generated;
// `npm run api:types`). Answers use the shared envelope: status, message, data, meta.
import type { paths } from "./schema"

export type ApiPath = keyof paths

export type Envelope<T> = {
  status: "success" | "error"
  message: string
  data?: T
  code?: string
  details?: Record<string, unknown>
  pagination?: { page: number; page_size: number; total_count: number; total_pages: number; has_next: boolean; has_prev: boolean }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

/** One call. `path` is a spec path (/api/v1/...) with its parameters already filled in. */
export async function api<T>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; query?: Record<string, string | number | boolean | undefined>; body?: unknown } = {},
): Promise<Envelope<T>> {
  const url = new URL(path, window.location.origin)
  for (const [key, value] of Object.entries(init.query ?? {})) if (value !== undefined && value !== "") url.searchParams.set(key, String(value))
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: init.body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
  })
  if (res.status === 401) {
    // The sign-in has ended (for example an expired token): sign in again and come back here.
    const back = `${window.location.pathname}${window.location.search}`
    // A full page load on purpose: /api/auth/login is a server route that redirects to the IAM.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(back)}`)
    throw new ApiError(401, "AUTHENTICATION_ERROR", "Not signed in")
  }
  const body = (await res.json().catch(() => ({ status: "error", message: res.statusText }))) as Envelope<T>
  if (!res.ok || body.status === "error") throw new ApiError(res.status, body.code ?? "GENERIC_ERROR", body.message, body.details)
  return body
}
