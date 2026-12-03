// Liveness for the container probe, and whether the campaigns API answers its health check.
import { NextResponse } from "next/server"
import { config } from "@/server/config"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  let reachable = config.campaignsApi.mock
  if (!reachable) {
    try {
      const headers: Record<string, string> = { Accept: "application/json" }
      if (config.campaignsApi.siteName) headers["x-frappe-site-name"] = config.campaignsApi.siteName
      const res = await fetch(`${config.campaignsApi.url}/api/v1/campaigns/health`, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(3_000),
      })
      reachable = res.ok
    } catch {
      reachable = false
    }
  }
  return NextResponse.json(
    { status: reachable ? "ok" : "degraded", campaignsApi: reachable ? "reachable" : "unreachable" },
    { headers: { "cache-control": "no-store" } },
  )
}
