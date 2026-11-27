// Home. The list, filters and analytics come in the next change; this shows the frame
// and the empty state, reading the real campaign list through the portal's /api/v1.
import { getTranslations } from "next-intl/server"
import { AppShell } from "@/components/shell/AppShell"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const user = await currentUser()
  const t = await getTranslations()
  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("campaigns")}</h1>
        {user.roles.includes("Campaign Manager") && (
          <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground" disabled>
            {t("new_campaign")}
          </button>
        )}
      </div>
      <div className="rounded-lg border border-border bg-card p-10 text-center text-muted-foreground">
        {t("no_campaigns_yet")}
      </div>
    </AppShell>
  )
}
