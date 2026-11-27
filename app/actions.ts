"use server"
// Keeps the language the user picked, for a year.
import { cookies } from "next/headers"
import { LOCALE_COOKIE, toLocale } from "@/i18n/locales"

export async function setLocale(value: string): Promise<void> {
  const store = await cookies()
  store.set(LOCALE_COOKIE, toLocale(value), { path: "/", maxAge: 31_536_000, sameSite: "lax" })
}
