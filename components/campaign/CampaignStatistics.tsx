"use client"
// One campaign's statistics by woreda (sent, running or finished campaigns).
import { useEffect, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { api } from "@/lib/api/client"
import { number } from "@/lib/format"
import { Card } from "@/components/ui/primitives"

type Stats = {
  columns: string[]
  rows: (Record<string, number | string> & { woreda_code: string; woreda: string })[]
  totals: Record<string, number>
  failures: { failure_code: string; provider_status: string; count: number }[]
}

export function CampaignStatistics({ name }: { name: string }) {
  const t = useTranslations()
  const locale = useLocale()
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    api<{ statistics: Stats }>(`/api/v1/campaigns/${encodeURIComponent(name)}/statistics`)
      .then(r => setStats(r.data?.statistics ?? null))
      .catch(() => setStats(null))
  }, [name])

  if (!stats) return null
  const columns = stats.columns.filter(c => ["targeted", "no_phone", "queued", "sent", "delivered", "failed", "expired", "linked"].includes(c))
  const label = (c: string) => (c === "linked" ? t("new_bot_links") : t(c))
  return (
    <Card title={t("statistics")}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr><th className="py-2">{t("woreda")}</th>{columns.map(c => <th key={c} className="py-2 text-right">{label(c)}</th>)}</tr>
          </thead>
          <tbody>
            {stats.rows.map(r => (
              <tr key={r.woreda_code} className="border-t border-border">
                <td className="py-2 font-medium">{r.woreda}</td>
                {columns.map(c => <td key={c} className="py-2 text-right">{number(Number(r[c] ?? 0), locale)}</td>)}
              </tr>
            ))}
            <tr className="border-t border-border font-semibold">
              <td className="py-2">{t("total")}</td>
              {columns.map(c => <td key={c} className="py-2 text-right">{number(stats.totals[c], locale)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  )
}
