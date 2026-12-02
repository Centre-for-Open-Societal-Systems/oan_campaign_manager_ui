"use client"
// Usage, as in Figma: SMS parts sent and delivered per month, client and campaign, with
// the monthly chart, the detail table, totals and CSV export.
import { useEffect, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { BarChart3, CircleCheck, Download, Info, Megaphone, Send } from "lucide-react"
import { api } from "@/lib/api/client"
import type { CampaignSummary, Sponsor, UsageData } from "@/lib/api/types"
import { downloadCsv, month, number, percent } from "@/lib/format"
import { Button, Card, ErrorNote, LabelledSelect } from "@/components/ui/primitives"

function lastMonths(n: number): string[] {
  const now = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    return d.toISOString().slice(0, 7)
  })
}

export function UsageView() {
  const t = useTranslations()
  const locale = useLocale()
  const months = lastMonths(12)
  const [from, setFrom] = useState(months[2])
  const [to, setTo] = useState(months[0])
  const [sponsor, setSponsor] = useState("")
  const [campaign, setCampaign] = useState("")
  const [data, setData] = useState<UsageData | null>(null)
  const [sponsors, setSponsors] = useState<Sponsor[]>([])
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ sponsors: Sponsor[] }>("/api/v1/campaign-sponsors").then(r => setSponsors(r.data?.sponsors ?? [])).catch(() => {})
    api<{ campaigns: CampaignSummary[] }>("/api/v1/campaigns", { query: { page_size: 100 } }).then(r => setCampaigns(r.data?.campaigns ?? [])).catch(() => {})
  }, [])

  useEffect(() => {
    api<UsageData>("/api/v1/campaign-usage", { query: { month_from: from, month_to: to, sponsor: sponsor || undefined, campaign: campaign || undefined } })
      .then(r => { setData(r.data ?? null); setError(null) })
      .catch(() => setError(t("error_try_again")))
  }, [from, to, sponsor, campaign, t])

  const max = Math.max(1, ...(data?.monthly ?? []).map(m => Math.max(m.parts_sent, m.parts_delivered)))
  const used = new Set((data?.rows ?? []).map(r => r.campaign))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold">{t("usage")}</h1>
          <p className="text-sm text-muted-foreground">{t("usage_subtitle")}</p>
        </div>
        <Button
          disabled={!data}
          onClick={() => data && downloadCsv("campaign-usage.csv", ["month", "client", "campaign", "parts_sent", "parts_delivered", "delivery_rate"], data.rows.map(r => [r.month, r.sponsor, r.campaign_name ?? r.campaign, r.parts_sent, r.parts_delivered, r.delivery_rate]))}
        >
          <Download size={16} aria-hidden /> {t("export_csv")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <LabelledSelect label={t("from")} value={from} onChange={e => setFrom(e.target.value)}>
          {months.map(m => <option key={m} value={m}>{month(m, locale)}</option>)}
        </LabelledSelect>
        <LabelledSelect label={t("to")} value={to} onChange={e => setTo(e.target.value)}>
          {months.map(m => <option key={m} value={m}>{month(m, locale)}</option>)}
        </LabelledSelect>
        <LabelledSelect label={t("client")} value={sponsor} onChange={e => setSponsor(e.target.value)}>
          <option value="">{t("all_clients")}</option>
          {sponsors.map(s => <option key={s.name} value={s.name}>{s.sponsor_name}</option>)}
        </LabelledSelect>
        <LabelledSelect label={t("campaign")} value={campaign} onChange={e => setCampaign(e.target.value)}>
          <option value="">{t("all_campaigns")}</option>
          {campaigns.map(c => <option key={c.name} value={c.name}>{c.campaign_name}</option>)}
        </LabelledSelect>
      </div>
      <ErrorNote message={error} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<Send size={18} />} label={t("parts_sent")} value={number(data?.totals.parts_sent, locale)} note={t("parts")} />
        <Kpi icon={<CircleCheck size={18} />} label={t("parts_delivered")} value={number(data?.totals.parts_delivered, locale)} note={t("parts")} />
        <Kpi icon={<BarChart3 size={18} />} label={t("delivery_rate")} value={percent(data?.totals.delivery_rate, locale)} />
        <Kpi icon={<Megaphone size={18} />} label={t("campaigns")} value={number(used.size, locale)} />
      </div>
      <p className="flex items-center gap-2 rounded-md bg-secondary px-4 py-2 text-sm text-primary-text"><Info size={14} aria-hidden /> {t("charge_basis_note")}</p>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[22rem_1fr]">
        <Card title={t("monthly_usage")}>
          <div className="mb-3 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#f5ae63]" />{t("parts_sent")}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-chart-1" />{t("parts_delivered")}</span>
          </div>
          <div className="flex h-48 items-end justify-around gap-4">
            {(data?.monthly ?? []).map(m => (
              <div key={m.month} className="flex flex-col items-center gap-1 text-xs">
                <span className="font-semibold">{number(m.parts_delivered, locale)}</span>
                <div className="flex h-36 items-end gap-1">
                  <div className="w-6 rounded-t bg-[#f5ae63]" style={{ height: `${(m.parts_sent / max) * 100}%` }} />
                  <div className="w-6 rounded-t bg-chart-1" style={{ height: `${(m.parts_delivered / max) * 100}%` }} />
                </div>
                <span className="text-muted-foreground">{month(m.month, locale)}</span>
              </div>
            ))}
          </div>
        </Card>
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <h2 className="px-5 pt-4 font-semibold">{t("usage_detail")}</h2>
          <table className="mt-2 w-full text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr><th className="px-4 py-3">{t("month")}</th><th className="px-4 py-3">{t("client")}</th><th className="px-4 py-3">{t("campaign")}</th><th className="px-4 py-3 text-right">{t("parts_sent")}</th><th className="px-4 py-3 text-right">{t("parts_delivered")}</th><th className="px-4 py-3 text-right">{t("delivery_rate")}</th></tr>
            </thead>
            <tbody>
              {data?.rows.map((r, i) => (
                <tr key={`${r.month}-${r.campaign}-${i}`} className="border-t border-border">
                  <td className="px-4 py-3">{month(r.month, locale)}</td>
                  <td className="px-4 py-3">{r.sponsor ?? "—"}</td>
                  <td className="px-4 py-3">{r.campaign_name ?? r.campaign}</td>
                  <td className="px-4 py-3 text-right">{number(r.parts_sent, locale)}</td>
                  <td className="px-4 py-3 text-right">{number(r.parts_delivered, locale)}</td>
                  <td className="px-4 py-3 text-right text-muted-foreground">{percent(r.delivery_rate, locale)}</td>
                </tr>
              ))}
              <tr className="border-t border-border bg-muted font-semibold">
                <td className="px-4 py-3" colSpan={3}>{t("total")}</td>
                <td className="px-4 py-3 text-right">{number(data?.totals.parts_sent, locale)}</td>
                <td className="px-4 py-3 text-right">{number(data?.totals.parts_delivered, locale)}</td>
                <td className="px-4 py-3 text-right">{percent(data?.totals.delivery_rate, locale)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function Kpi({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note?: string }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-md bg-secondary text-primary-text" aria-hidden>{icon}</span>
      <div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold">{value} {note && <span className="text-xs font-normal text-muted-foreground">{note}</span>}</div>
      </div>
    </div>
  )
}
