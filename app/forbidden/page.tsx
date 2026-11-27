import { getTranslations } from "next-intl/server"

export default async function ForbiddenPage() {
  const t = await getTranslations()
  return (
    <main className="mx-auto mt-24 max-w-lg rounded-lg border border-border bg-card p-8 text-center">
      <h1 className="mb-3 text-xl font-semibold">{t("forbidden_title")}</h1>
      <p className="mb-6 text-muted-foreground">{t("forbidden_body")}</p>
      <a href="/api/auth/logout" className="text-primary-text underline">
        {t("sign_out")}
      </a>
    </main>
  )
}
