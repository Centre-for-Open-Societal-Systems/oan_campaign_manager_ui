// Sign out through the backend's oan_auth_service (/api/v1/auth/logout), which ends the
// IAM session, relays cookie-clearing Set-Cookie headers, and ends the provider session
// server-to-server when possible (else returns logout_url).
import { NextResponse, type NextRequest } from "next/server"
import { config } from "@/server/config"
import { LOGIN_ATTEMPT_COOKIE, SESSION_COOKIES } from "@/server/auth/session"
import { backendHeaders } from "@/server/auth/login-provider"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get("X-Access-Token")?.value
  const landing = `${config.staffPortalUrl || config.publicUrl}/`
  let target = landing
  let relayedSetCookies: string[] = []

  if (accessToken && config.auth.enabled) {
    const cookie = SESSION_COOKIES.flatMap(name => {
      const value = request.cookies.get(name)?.value
      return value ? [`${name}=${value}`] : []
    }).join("; ")
    try {
      const res = await fetch(`${config.campaignsApi.url}/api/v1/auth/logout`, {
        method: "POST",
        headers: backendHeaders({
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          Cookie: cookie,
        }),
        body: JSON.stringify({ access_token: accessToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      })
      relayedSetCookies = res.headers.getSetCookie?.() ?? []
      const payload = (await res.json().catch(() => ({}))) as { data?: { logout_url?: string } }
      if (payload.data?.logout_url) target = payload.data.logout_url
    } catch (error) {
      console.warn("[auth] backend logout failed, clearing the session here:", error instanceof Error ? error.message : error)
    }
  }

  return clearSession(NextResponse.redirect(target), relayedSetCookies)
}

function clearSession(response: NextResponse, relayedSetCookies: string[]): NextResponse {
  for (const header of relayedSetCookies) response.headers.append("set-cookie", header)
  response.cookies.delete(LOGIN_ATTEMPT_COOKIE)
  for (const name of SESSION_COOKIES) {
    response.cookies.set(name, "", { maxAge: 0, path: "/", ...(config.auth.cookieDomain ? { domain: config.auth.cookieDomain } : {}) })
  }
  return response
}
