// Home: the campaign list, filters and analytics (components/home/HomeView.tsx).
import { Suspense } from "react"
import { AppShell } from "@/components/shell/AppShell"
import { HomeView } from "@/components/home/HomeView"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const user = await currentUser()
  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <Suspense>
        <HomeView canCreate={user.roles.includes("Campaign Manager")} />
      </Suspense>
    </AppShell>
  )
}
