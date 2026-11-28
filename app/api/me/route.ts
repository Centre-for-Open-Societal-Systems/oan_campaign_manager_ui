// The signed-in user, for the header: name and campaign roles. No token is returned.
import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { checkSession } from "@/server/auth/session"
import { config } from "@/server/config"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const session = await checkSession(await cookies())
  if (session.kind !== "ok") {
    return NextResponse.json({ status: "error", code: "AUTHENTICATION_ERROR", message: "Not signed in" }, { status: 401 })
  }
  return NextResponse.json(
    { name: session.user.name, roles: session.user.roles, links: { staffPortal: config.staffPortalUrl || null } },
    { headers: { "cache-control": "no-store" } },
  )
}
