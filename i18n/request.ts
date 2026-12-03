// The language comes from the user's choice (a cookie set by the language switch), else
// DEFAULT_LOCALE. Amharic falls back to English for the few texts not translated yet
// (messages/am-pending.json lists them).
import { cookies } from "next/headers"
import { getRequestConfig } from "next-intl/server"
import en from "@/messages/en.json"
import am from "@/messages/am.json"
import { LOCALE_COOKIE, toLocale } from "./locales"

export default getRequestConfig(async () => {
  const store = await cookies()
  const locale = toLocale(store.get(LOCALE_COOKIE)?.value, toLocale(process.env.DEFAULT_LOCALE))
  return {
    locale,
    messages: locale === "am" ? { ...en, ...am } : en,
    timeZone: "Africa/Addis_Ababa",
  }
})
