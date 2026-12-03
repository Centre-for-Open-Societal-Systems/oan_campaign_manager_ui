import { Suspense } from "react"
import { UsageView } from "@/components/usage/UsageView"
import { AppShell } from "@/components/shell/AppShell"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function Page() {
  const user = await currentUser()

  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <Suspense><UsageView /></Suspense>
    </AppShell>
  )
}
