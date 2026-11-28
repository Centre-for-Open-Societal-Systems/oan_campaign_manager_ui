import { AppShell } from "@/components/shell/AppShell"
import { CampaignPage } from "@/components/campaign/CampaignPage"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function CampaignDetailPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  const user = await currentUser()
  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <CampaignPage name={decodeURIComponent(name)} canCreate={user.roles.includes("Campaign Manager")} isApprover={user.roles.includes("Campaign Approver")} />
    </AppShell>
  )
}
