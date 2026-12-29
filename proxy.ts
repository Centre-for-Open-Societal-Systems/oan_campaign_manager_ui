// Every request passes through here (Next.js proxy, Node runtime) before it reaches a
// page or an API route. No session sends a page to the registry's IAM login and fails an
// API call with 401; a session without a campaign role gets the 403 page or a 403 answer.
//
// IAM scopes its session cookies to the registry's cookie domain, so the portal only
// sees them on its own host. A request for any other host (localhost, a pod IP) is sent
// to PUBLIC_URL first; otherwise every visit would start a login that never completes.
import { NextResponse, type NextRequest } from "next/server"
import { checkSession, LOGIN_ATTEMPT_COOKIE } from "@/server/auth/session"

function canonicalRedirect(request: NextRequest): NextResponse | null {
  const publicUrl = process.env.PUBLIC_URL?.trim()
  if (!publicUrl) return null
  let canonical: URL
  try {
    canonical = new URL(publicUrl)
  } catch {
    return null
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (!host || host.toLowerCase() === canonical.host.toLowerCase()) return null
  const { pathname, search } = request.nextUrl
  return NextResponse.redirect(new URL(`${pathname}${search}`, canonical), 308)
}

const PUBLIC_PATHS = ["/api/health", "/api/auth/login", "/api/auth/logout", "/forbidden"]

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname === "/api/health") return NextResponse.next() // probes hit the pod address
  const redirect = canonicalRedirect(request)
  if (redirect) return redirect
  if (PUBLIC_PATHS.some(path => pathname === path)) return NextResponse.next()

  const isApi = pathname.startsWith("/api/")
  const session = await checkSession(request.cookies)

  switch (session.kind) {
    case "ok": {
      const response = NextResponse.next()
      if (request.cookies.get(LOGIN_ATTEMPT_COOKIE)) response.cookies.delete(LOGIN_ATTEMPT_COOKIE)
      return response
    }
    case "anonymous": {
      if (isApi) return NextResponse.json({ status: "error", code: "AUTHENTICATION_ERROR", message: "Not signed in" }, { status: 401 })
      // The identity provider answered the sign-in, but the backend refuses the token: the account has
      // no role for this app (the backend answers every refusal with the same 401). Sending the user
      // to login again would loop through their still-active provider session.
      if (request.cookies.get(LOGIN_ATTEMPT_COOKIE) && request.cookies.get("X-Access-Token"))
        return NextResponse.rewrite(new URL("/forbidden", request.url), { status: 403 })
      const login = new URL("/api/auth/login", request.url)
      login.searchParams.set("returnTo", `${pathname}${search}`)
      return NextResponse.redirect(login)
    }
    case "forbidden":
      if (isApi)
        return NextResponse.json(
          { status: "error", code: "PERMISSION_DENIED", message: "The campaign portal is not granted to this user" },
          { status: 403 },
        )
      return NextResponse.rewrite(new URL("/forbidden", request.url), { status: 403 })
    case "unavailable":
      console.error("[auth] session check failed:", session.message)
      return isApi
        ? NextResponse.json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "Sign-in service unavailable" }, { status: 503 })
        : new NextResponse("The sign-in service is unavailable. Try again shortly.", { status: 503 })
  }
}

export const config = {
  // Everything except Next's own static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
