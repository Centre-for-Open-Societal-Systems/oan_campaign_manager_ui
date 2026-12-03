import { Suspense } from "react"
import { redirect } from "next/navigation"
import { SettingsView } from "@/components/settings/SettingsView"
import { AppShell } from "@/components/shell/AppShell"
import { currentUser } from "@/lib/session"
import { config } from "@/server/config"

export const dynamic = "force-dynamic"

export default async function Page() {
  const user = await currentUser()
  if (!user.roles.includes("System Manager")) redirect("/")
  return (
    <AppShell user={user} mock={config.campaignsApi.mock}>
      <Suspense><SettingsView /></Suspense>
    </AppShell>
  )
}
