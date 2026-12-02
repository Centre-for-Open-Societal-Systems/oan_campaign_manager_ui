import { Suspense } from "react"
import { TemplatesView } from "@/components/templates/TemplatesView"
import { AppShell } from "@/components/shell/AppShell"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function Page() {
  const user = await currentUser()

  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <Suspense><TemplatesView isManager={user.roles.includes("Campaign Manager")} isApprover={user.roles.includes("Campaign Approver")} /></Suspense>
    </AppShell>
  )
}
