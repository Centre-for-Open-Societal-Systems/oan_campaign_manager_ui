"use client"
// EN / አማ switch from the Figma header. The choice is kept in a cookie for a year.
import { useLocale, useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { setLocale } from "@/app/actions"
import { LOCALES, type Locale } from "@/i18n/locales"

export function LanguageSwitch() {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()

  async function choose(next: Locale) {
    await setLocale(next)
    router.refresh()
  }

  return (
    <div role="group" aria-label={t("language")} className="flex rounded-full border border-border bg-card p-0.5 text-sm">
      {LOCALES.map(code => (
        <button
          key={code}
          type="button"
          onClick={() => choose(code)}
          aria-pressed={locale === code}
          className={`rounded-full px-3 py-1 ${locale === code ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          {t(code === "en" ? "lang_en" : "lang_am")}
        </button>
      ))}
    </div>
  )
}
