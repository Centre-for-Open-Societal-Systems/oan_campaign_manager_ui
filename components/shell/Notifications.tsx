"use client"
// The bell: waiting for approval, started sending, paused, rejected (last 30 days).
import Link from "next/link"
import { useEffect, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Bell } from "lucide-react"
import { api } from "@/lib/api/client"
import type { Notification } from "@/lib/api/types"
import { date } from "@/lib/format"

export function Notifications() {
  const t = useTranslations()
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Notification[]>([])

  useEffect(() => {
    api<{ notifications: Notification[] }>("/api/v1/campaign-notifications")
      .then(res => setItems(res.data?.notifications ?? []))
      .catch(() => setItems([]))
  }, [])

  return (
    <div className="relative">
      <button type="button" aria-label={t("notifications")} aria-expanded={open} onClick={() => setOpen(!open)} className="relative text-muted-foreground">
        <Bell size={18} aria-hidden />
        {items.length > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-highlight px-1 text-[10px] text-white">{items.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-80 rounded-lg border border-border bg-card p-2 shadow-lg">
          <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">{t("notifications")}</div>
          {items.length === 0 && <div className="px-2 py-4 text-sm text-muted-foreground">{t("no_notifications")}</div>}
          {items.map(n => (
            <Link key={`${n.kind}-${n.campaign}`} href={`/campaigns/${encodeURIComponent(n.campaign)}`} onClick={() => setOpen(false)} className="block rounded-md px-2 py-2 text-sm hover:bg-muted">
              <div className="font-medium">{t(n.kind)}</div>
              <div className="text-muted-foreground">{n.campaign_name}</div>
              <div className="text-xs text-muted-foreground">{date(n.at, locale, true)}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
