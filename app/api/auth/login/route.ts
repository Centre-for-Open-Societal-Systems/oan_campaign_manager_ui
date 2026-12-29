// Starts login at the registry's IAM, which sends the user to Keycloak and then back to
// `returnTo` on this portal with its session cookies set.
import { NextResponse, type NextRequest } from "next/server"
import { config } from "@/server/config"
import { LOGIN_ATTEMPT_COOKIE, safeReturnPath } from "@/server/auth/session"
import { startSignIn } from "@/server/auth/login-provider"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const returnTo = `${config.publicUrl}${safeReturnPath(request.nextUrl.searchParams.get("returnTo"))}`
  try {
    const response = NextResponse.redirect(await startSignIn(returnTo))
    // Lets the proxy tell "came back from a login that gave no campaign access" from an expired session.
    response.cookies.set(LOGIN_ATTEMPT_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: config.publicUrl.startsWith("https:"), maxAge: 120, path: "/" })
    return response
  } catch (error) {
    console.error("[auth] could not start login:", error instanceof Error ? error.message : error)
    return new NextResponse("Could not reach the sign-in service. Try again shortly.", { status: 503 })
  }
}
