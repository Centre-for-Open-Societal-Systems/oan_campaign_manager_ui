// Starts an IAM login through the backend's oan_auth_service (/api/v1/auth/iam/login).
// The portal knows no IAM URL or provider id; oan_auth_service picks the enabled
// OAN IAM Service row and returns the identity provider redirect_url.
import { config } from "../config"

export function backendHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json", ...extra }
  if (config.campaignsApi.siteName) headers["x-frappe-site-name"] = config.campaignsApi.siteName
  return headers
}

export async function startSignIn(redirectUri: string): Promise<string> {
  const res = await fetch(`${config.campaignsApi.url}/api/v1/auth/iam/login`, {
    method: "POST",
    headers: backendHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ return_url: redirectUri }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
  const payload = (await res.json().catch(() => ({}))) as { data?: { redirect_url?: string } }
  const redirectUrl = payload.data?.redirect_url
  if (!res.ok || !redirectUrl) throw new Error(`auth/iam/login returned HTTP ${res.status}`)
  return redirectUrl
}
