import { redirect } from "next/navigation"
import { AppShell } from "@/components/shell/AppShell"
import { CampaignPage } from "@/components/campaign/CampaignPage"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function NewCampaignPage() {
  const user = await currentUser()
  if (!user.roles.includes("Campaign Manager")) redirect("/")
  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <CampaignPage name={null} canCreate isApprover={user.roles.includes("Campaign Approver")} />
    </AppShell>
  )
}
