// The signed-in user for a server component. proxy.ts has already let the request in,
// so a missing session here means the cookies changed in between: treat it as signed out.
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { checkSession, type SessionUser } from "@/server/auth/session"

export async function currentUser(): Promise<SessionUser> {
  const session = await checkSession(await cookies())
  if (session.kind === "ok") return session.user
  if (session.kind === "forbidden") redirect("/forbidden")
  redirect("/api/auth/login")
}
