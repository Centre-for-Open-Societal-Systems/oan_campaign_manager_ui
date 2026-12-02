"use client"
// Home, as in the Figma design: KPI cards, area filters and status chips with counts, the
// campaign table, and delivery analytics for the filtered campaigns and areas.
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Download, Link2, Megaphone, Send, TriangleAlert } from "lucide-react"
import { api } from "@/lib/api/client"
import { STATUSES, type CampaignList, type CampaignStatus, type CampaignSummary, type Overview } from "@/lib/api/types"
import { date, downloadCsv, number, percent } from "@/lib/format"
import { useAreas } from "@/lib/useAreas"
import { Bar, Button, Card, Chip, ErrorNote, LabelledSelect, StatusBadge } from "@/components/ui/primitives"
import { DailyTrend } from "./DailyTrend"

const STATUS_KEY: Record<CampaignStatus, string> = {
  Draft: "draft",
  Submitted: "submitted",
  Rejected: "rejected",
  Approved: "approved",
  Running: "running",
  Paused: "paused",
  Completed: "completed",
  Cancelled: "cancelled",
}
const AUDIENCE_KEY = { Farmers: "farmers", Staff: "staff", Participants: "participants" } as const
const BREAKDOWN: { key: keyof Overview["breakdown"]; color: string }[] = [
  { key: "targeted", color: "bg-chart-1" },
  { key: "no_phone", color: "bg-chart-4" },
  { key: "skipped", color: "bg-chart-4" },
  { key: "queued", color: "bg-chart-3" },
  { key: "sent", color: "bg-chart-3" },
  { key: "delivered", color: "bg-success" },
  { key: "failed", color: "bg-destructive" },
  { key: "expired", color: "bg-warning" },
]

export function HomeView({ canCreate }: { canCreate: boolean }) {
  const t = useTranslations()
  const locale = useLocale()
  const search = useSearchParams().get("q") ?? ""
  const [region, setRegion] = useState("")
  const [zone, setZone] = useState("")
  const [woreda, setWoreda] = useState("")
  const [status, setStatus] = useState<CampaignStatus | "">("")
  const [list, setList] = useState<CampaignList | null>(null)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const zones = useMemo(() => (zone ? [zone] : []), [zone])
  const { regions, zoneOptions, woredaOptions } = useAreas(region, zones)

  useEffect(() => {
    const filters = { search: search || undefined, region: region || undefined, zones: zone || undefined, woredas: woreda || undefined }
    let live = true
    Promise.all([
      api<CampaignList>("/api/v1/campaigns", { query: { ...filters, status: status || undefined, page_size: 100 } }),
      api<Overview>("/api/v1/campaign-statistics", { query: { ...filters, status: status || undefined } }),
    ])
      .then(([l, o]) => {
        if (!live) return
        setList(l.data ?? null)
        setOverview(o.data ?? null)
        setError(null)
      })
      .catch(() => live && setError(t("error_try_again")))
    return () => {
      live = false
    }
  }, [search, region, zone, woreda, status, t])

  const counts = list?.status_counts
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0
  const k = overview?.kpis
  const max = Math.max(1, ...BREAKDOWN.map(b => overview?.breakdown[b.key] ?? 0))

  function exportCsv() {
    if (!overview) return
    downloadCsv(
      "campaign-analytics.csv",
      ["measure", "value"],
      [
        ...BREAKDOWN.map(b => [b.key, overview.breakdown[b.key]]),
        ["messages_retried", overview.retries.messages_retried],
        ["total_attempts", overview.retries.total_attempts],
        ...overview.failures.map(f => [`failure ${f.failure_code} ${f.provider_status}`, f.count]),
      ],
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold">{t("campaigns")}</h1>
        {canCreate && (
          <Link href="/campaigns/new" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            + {t("new_campaign")}
          </Link>
        )}
      </div>

      <ErrorNote message={error} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<Megaphone size={18} />} label={t("active_campaigns")} value={number(k?.active_campaigns, locale)} note={t("running_now")} />
        <Kpi icon={<Send size={18} />} label={t("sms_delivered_this_month")} value={number(k?.sms_delivered_this_month, locale)} note={t("parts")} />
        <Kpi icon={<TriangleAlert size={18} />} label={t("failure_rate")} value={percent(k?.failure_rate, locale)} note={t("of_sms_queued")} />
        <Kpi icon={<Link2 size={18} />} label={t("new_bot_links")} value={number(k?.new_bot_links, locale)} note={t("invitations_only")} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <LabelledSelect label={t("region")} value={region} onChange={e => { setRegion(e.target.value); setZone(""); setWoreda("") }}>
          <option value="">{t("all_regions")}</option>
          {regions.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}
        </LabelledSelect>
        <LabelledSelect label={t("zone")} value={zone} onChange={e => { setZone(e.target.value); setWoreda("") }}>
          <option value="">{t("all_zones")}</option>
          {zoneOptions.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}
        </LabelledSelect>
        <LabelledSelect label={t("woreda")} value={woreda} onChange={e => setWoreda(e.target.value)}>
          <option value="">{t("all_woredas")}</option>
          {woredaOptions.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}
        </LabelledSelect>
        <Chip active={!status} count={total} onClick={() => setStatus("")}>{t("all")}</Chip>
        {STATUSES.filter(s => s !== "Rejected" || (counts?.Rejected ?? 0) > 0).map(s => (
          <Chip key={s} active={status === s} count={counts?.[s] ?? 0} onClick={() => setStatus(s)}>
            {t(STATUS_KEY[s])}
          </Chip>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">{t("campaign")}</th>
              <th className="px-4 py-3 font-medium">{t("audience")}</th>
              <th className="px-4 py-3 font-medium">{t("status")}</th>
              <th className="px-4 py-3 font-medium">{t("areas")}</th>
              <th className="px-4 py-3 font-medium">{t("progress")}</th>
              <th className="px-4 py-3 font-medium">{t("start_date")}</th>
            </tr>
          </thead>
          <tbody>
            {list?.campaigns.map(c => (
              <tr key={c.name} className="border-t border-border hover:bg-background">
                <td className="px-4 py-3 font-semibold">
                  <Link href={`/campaigns/${encodeURIComponent(c.name)}`} className="hover:underline">{c.campaign_name}</Link>
                </td>
                <td className="px-4 py-3">{t(AUDIENCE_KEY[c.audience])}</td>
                <td className="px-4 py-3"><StatusBadge status={c.status} label={t(STATUS_KEY[c.status])} /></td>
                <td className="px-4 py-3">
                  {c.zones} {t("zones_lc")} · {c.woredas} {t("woredas_lc")}
                </td>
                <td className="w-48 px-4 py-3">
                  <Bar value={c.totals.delivered} max={c.totals.targeted} />
                  <div className="mt-1 text-xs text-muted-foreground">
                    {number(c.totals.delivered, locale)} / {number(c.totals.targeted, locale)}
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{startLabel(c, locale, t("not_started"))}</td>
              </tr>
            ))}
            {list && list.campaigns.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">{total ? t("nothing_matches") : t("no_campaigns_yet")}</td></tr>
            )}
            {!list && !error && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">{t("loading")}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-xl font-semibold">{t("analytics")}</h2>
          <p className="text-sm text-muted-foreground">{t("analytics_scope")}</p>
        </div>
        <Button onClick={exportCsv} disabled={!overview}><Download size={16} aria-hidden /> {t("export_csv")}</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title={t("delivery_breakdown")} className="xl:col-span-2">
          <div className="flex flex-col gap-3">
            {BREAKDOWN.map(b => (
              <div key={b.key} className="grid grid-cols-[8rem_1fr_5rem] items-center gap-4 text-sm">
                <span className="text-muted-foreground">{t(b.key)}</span>
                <Bar value={overview?.breakdown[b.key] ?? 0} max={max} color={b.color} />
                <span className="text-right font-semibold">{number(overview?.breakdown[b.key], locale)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title={t("retries")}>
          <div className="flex flex-col gap-3">
            <div className="rounded-md bg-secondary p-4">
              <div className="text-sm text-primary-text">{t("messages_retried")}</div>
              <div className="text-3xl font-semibold">
                {number(overview?.retries.messages_retried, locale)}{" "}
                <span className="text-sm font-normal text-muted-foreground">{percent(overview?.retries.retried_share, locale)}</span>
              </div>
            </div>
            <div className="rounded-md bg-secondary p-4">
              <div className="text-sm text-primary-text">{t("total_attempts")}</div>
              <div className="text-3xl font-semibold">{number(overview?.retries.total_attempts, locale)}</div>
            </div>
          </div>
        </Card>
        <Card title={t("daily_trend")} subtitle={t("last_14_days")} className="xl:col-span-2">
          <DailyTrend days={overview?.daily ?? []} queuedLabel={t("queued")} deliveredLabel={t("delivered")} locale={locale} />
        </Card>
        <Card title={t("failures_by_gateway_code")}>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr><th className="py-2">{t("code")}</th><th className="py-2">{t("provider_status")}</th><th className="py-2 text-right">{t("count")}</th></tr>
            </thead>
            <tbody>
              {overview?.failures.map(f => (
                <tr key={`${f.failure_code}-${f.provider_status}`} className="border-t border-border">
                  <td className="py-2 font-semibold">{f.failure_code || "—"}</td>
                  <td className="py-2">{f.provider_status || "—"}</td>
                  <td className="py-2 text-right">{number(f.count, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  )
}

/** Start date for the table: the set start time; else, once the campaign has run, its approval
 * (it starts at the first wave run after it); "Not started" only before it runs. */
export function startLabel(c: Pick<CampaignSummary, "status" | "start_time" | "approved_on">, locale: string, notStarted: string): string {
  if (c.start_time) return date(c.start_time, locale)
  if (["Running", "Paused", "Completed"].includes(c.status) && c.approved_on) return date(c.approved_on, locale)
  if (c.status === "Cancelled") return "—"
  return notStarted
}

function Kpi({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-md bg-secondary text-primary-text" aria-hidden>{icon}</span>
      <div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold">
          {value} <span className="text-xs font-normal text-muted-foreground">{note}</span>
        </div>
      </div>
    </div>
  )
}
