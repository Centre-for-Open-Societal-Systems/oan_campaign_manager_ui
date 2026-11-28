// The frame every screen sits in, from the Figma design: the left navigation
// (CAMPAIGNS: Campaigns, Templates, Usage, Settings), and the top bar with search, the
// language switch, notifications, the user and sign out. Settings shows only to a
// System Manager, the one role the backend lets change them.
import Link from "next/link"
import { Bell, LogOut, Megaphone, FileText, BarChart3, Settings } from "lucide-react"
import { getTranslations } from "next-intl/server"
import type { SessionUser } from "@/server/auth/session"
import { LanguageSwitch } from "./LanguageSwitch"

const ROLE_KEY = {
  "Campaign Manager": "role_campaign_manager",
  "Campaign Approver": "role_campaign_approver",
  "Campaign Viewer": "role_campaign_viewer",
  "System Manager": "role_system_manager",
} as const

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "?"
}

export async function AppShell({ user, mock, children }: { user: SessionUser; mock: boolean; children: React.ReactNode }) {
  const t = await getTranslations()
  const nav = [
    { href: "/", key: "campaigns", icon: Megaphone },
    { href: "/templates", key: "templates", icon: FileText },
    { href: "/usage", key: "usage", icon: BarChart3 },
    ...(user.roles.includes("System Manager") ? [{ href: "/settings", key: "settings", icon: Settings }] : []),
  ] as const
  const role = user.roles[0]

  return (
    <div className="flex min-h-screen">
      <aside className="w-60 shrink-0 border-r border-border bg-sidebar px-4 py-6">
        <div className="mb-8 px-2 text-lg font-semibold text-primary-text">{t("campaign_manager")}</div>
        <div className="mb-2 px-2 text-xs font-semibold tracking-wide text-muted-foreground">{t("nav_section_campaigns")}</div>
        <nav className="flex flex-col gap-1">
          {nav.map(item => (
            <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-secondary">
              <item.icon size={16} aria-hidden />
              {t(item.key)}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-border bg-card px-6 py-3">
          <input
            type="search"
            aria-label={t("search_campaigns")}
            placeholder={t("search_campaigns")}
            className="w-80 rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          />
          {mock && <span className="rounded-full bg-accent-tint px-3 py-1 text-xs text-warning">{t("mock_mode")}</span>}
          <div className="ml-auto flex items-center gap-4">
            <LanguageSwitch />
            <button type="button" aria-label={t("notifications")} className="text-muted-foreground">
              <Bell size={18} aria-hidden />
            </button>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary-text">
                {initials(user.name)}
              </span>
              <div className="text-sm leading-tight">
                <div>{user.name}</div>
                {role && <div className="text-xs text-muted-foreground">{t(ROLE_KEY[role])}</div>}
              </div>
            </div>
            <a href="/api/auth/logout" aria-label={t("sign_out")} className="text-muted-foreground">
              <LogOut size={18} aria-hidden />
            </a>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  )
}
