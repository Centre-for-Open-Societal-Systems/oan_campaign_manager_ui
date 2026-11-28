// /api/v1/... on this portal: forwarded to the OAN Campaigns API with the user's token
// (server/campaigns-api.ts). The session itself is checked in proxy.ts before this runs.
import { cookies } from "next/headers"
import type { NextRequest } from "next/server"
import { accessToken } from "@/server/auth/session"
import { forward } from "@/server/campaigns-api"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params
  const body = request.method === "GET" ? null : await request.arrayBuffer()
  return forward({
    method: request.method,
    segments: path,
    search: request.nextUrl.search,
    headers: request.headers,
    body,
    token: accessToken(await cookies()),
  })
}

export const GET = handle
export const POST = handle
export const PATCH = handle
export const PUT = handle
export const DELETE = handle
