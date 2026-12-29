"use client"
// The campaign page, as in the Figma editor: details, the two messages with live SMS part
// counts and saved texts, areas with the wave plan, the schedule, the QR code and the
// actions the caller may take now. A campaign that cannot be edited (submitted, running,
// ...) shows the same page read-only, with its statistics and life-cycle actions.
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ArrowDown, ArrowUp, Check, Download, Link2, RefreshCw, Send } from "lucide-react"
import { api, ApiError } from "@/lib/api/client"
import type { CampaignDetail, MessageMeasure, Sponsor, Template } from "@/lib/api/types"
import { date, number } from "@/lib/format"
import { useAreas } from "@/lib/useAreas"
import { Button, Card, ErrorNote, Field, StatusBadge, inputClass } from "@/components/ui/primitives"
import { ApproveDialog } from "./ApproveDialog"
import { CampaignStatistics } from "./CampaignStatistics"

type Form = {
  campaign_name: string
  purpose: "Invitation" | "Announcement"
  audience: "Farmers" | "Staff" | "Participants"
  sponsor: string
  bot_link: string
  max_parts: number
  message_en: string
  message_am: string
  en_template: string
  am_template: string
  target_level: "Woreda" | "Zone" | "Region"
  areas: string[]
  start_time: string
  daily_cap: string
  sending_from: string
  sending_to: string
}

const EMPTY: Form = {
  campaign_name: "",
  purpose: "Invitation",
  audience: "Farmers",
  sponsor: "",
  bot_link: "",
  max_parts: 1,
  message_en: "",
  message_am: "",
  en_template: "",
  am_template: "",
  target_level: "Woreda",
  areas: [],
  start_time: "",
  daily_cap: "",
  sending_from: "",
  sending_to: "",
}
const STATUS_KEY: Record<string, string> = {
  Draft: "draft", Submitted: "submitted", Rejected: "rejected", Approved: "approved",
  Running: "running", Paused: "paused", Completed: "completed", Cancelled: "cancelled",
}
const AUTO_SAVE_MS = 30_000

/** ISO date-time from the backend to the value of a datetime-local input (Addis Ababa). */
function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d)
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "00"
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`
}

function fromDetail(d: CampaignDetail): Form {
  return {
    campaign_name: d.campaign_name,
    purpose: d.purpose,
    audience: d.audience,
    sponsor: d.sponsor ?? "",
    bot_link: d.bot_link ?? "",
    max_parts: d.max_parts,
    message_en: d.messages.en.text,
    message_am: d.messages.am.text,
    en_template: d.messages.en.template ?? "",
    am_template: d.messages.am.template ?? "",
    target_level: d.areas.target_level,
    areas: d.areas.selected,
    start_time: toLocalInput(d.start_time),
    daily_cap: d.daily_cap ? String(d.daily_cap) : "",
    sending_from: d.sending_from?.slice(0, 5) ?? "",
    sending_to: d.sending_to?.slice(0, 5) ?? "",
  }
}

function toBody(f: Form) {
  return {
    campaign_name: f.campaign_name,
    purpose: f.purpose,
    audience: f.audience,
    sponsor: f.sponsor || null,
    bot_link: f.bot_link || null,
    max_parts: f.max_parts,
    message_en: f.message_en,
    message_am: f.message_am,
    en_template: f.en_template || null,
    am_template: f.am_template || null,
    target_level: f.target_level,
    areas: f.areas,
    // A datetime-local value is Addis Ababa time (UTC+3, no daylight saving).
    start_time: f.start_time ? `${f.start_time}:00+03:00` : null,
    daily_cap: f.daily_cap ? Number(f.daily_cap) : null,
    sending_from: f.sending_from ? `${f.sending_from}:00` : null,
    sending_to: f.sending_to ? `${f.sending_to}:00` : null,
  }
}

function message(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const detail = Object.values(error.details ?? {})[0]
    return typeof detail === "string" ? `${error.message}: ${detail}` : error.message
  }
  return fallback
}

export function CampaignPage({ name, canCreate, isApprover }: { name: string | null; canCreate: boolean; isApprover: boolean }) {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const [detail, setDetail] = useState<CampaignDetail | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [dirty, setDirty] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [templates, setTemplates] = useState<Template[]>([])
  const [sponsors, setSponsors] = useState<Sponsor[]>([])
  const [counts, setCounts] = useState<{ en: MessageMeasure | null; am: MessageMeasure | null }>({ en: null, am: null })
  const [qr, setQr] = useState<{ link: string; svg: string } | null>(null)
  const [lastSync, setLastSync] = useState<string | null>(null)
  const [approving, setApproving] = useState(false)
  const [areaRegion, setAreaRegion] = useState("")
  const [areaZone, setAreaZone] = useState("")
  const editable = name === null ? canCreate : Boolean(detail?.actions.can_edit)
  const areaZones = useMemo(() => (areaZone ? [areaZone] : []), [areaZone])
  const { regions, zoneOptions, woredaOptions } = useAreas(areaRegion, areaZones)

  const load = useCallback(async () => {
    if (!name) return
    const res = await api<{ campaign: CampaignDetail }>(`/api/v1/campaigns/${encodeURIComponent(name)}`)
    if (res.data) {
      setDetail(res.data.campaign)
      setForm(fromDetail(res.data.campaign))
      setDirty(false)
    }
    api<{ link: string; svg: string }>(`/api/v1/campaigns/${encodeURIComponent(name)}/qr`).then(r => setQr(r.data ?? null)).catch(() => setQr(null))
  }, [name])

  useEffect(() => {
    // load() sets state only after its first await (the fetch), not during the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch(e => setError(message(e, t("error_try_again"))))
    api<{ templates: Template[] }>("/api/v1/campaign-templates", { query: { status: "Approved", page_size: 100 } }).then(r => setTemplates(r.data?.templates ?? [])).catch(() => {})
    api<{ sponsors: Sponsor[] }>("/api/v1/campaign-sponsors").then(r => setSponsors(r.data?.sponsors ?? [])).catch(() => {})
    api<{ synced_on: string | null }>("/api/v1/campaign-areas/sync").then(r => setLastSync(r.data?.synced_on ?? null)).catch(() => {})
  }, [load, t])

  // Live counts, as the message will be sent (bot link filled), a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const key of ["en", "am"] as const) {
        const text = key === "en" ? form.message_en : form.message_am
        api<MessageMeasure>("/api/v1/campaign-messages/count", { method: "POST", body: { text, bot_link: form.bot_link || null } })
          .then(r => setCounts(c => ({ ...c, [key]: r.data ?? null })))
          .catch(() => {})
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [form.message_en, form.message_am, form.bot_link])

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm(f => ({ ...f, [key]: value }))
    setDirty(true)
  }

  const save = useCallback(async (): Promise<string | null> => {
    setBusy(true)
    setError(null)
    try {
      if (!name) {
        const res = await api<{ campaign: CampaignDetail }>("/api/v1/campaigns", { method: "POST", body: toBody(form) })
        const created = res.data!.campaign.name
        setDirty(false)
        router.replace(`/campaigns/${encodeURIComponent(created)}`)
        return created
      }
      const res = await api<{ campaign: CampaignDetail }>(`/api/v1/campaigns/${encodeURIComponent(name)}`, { method: "PATCH", body: toBody(form) })
      if (res.data) {
        setDetail(res.data.campaign)
        setForm(fromDetail(res.data.campaign))
      }
      setDirty(false)
      setSavedAt(new Date().toISOString())
      return name
    } catch (e) {
      setError(message(e, t("error_try_again")))
      return null
    } finally {
      setBusy(false)
    }
  }, [form, name, router, t])

  // Auto-save an open draft every 30 seconds while it has changes.
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  }, [save])
  useEffect(() => {
    if (!name || !editable || !dirty) return
    const timer = setTimeout(() => void saveRef.current(), AUTO_SAVE_MS)
    return () => clearTimeout(timer)
  }, [name, editable, dirty, form])

  async function act(path: string, body?: unknown, confirmText?: string) {
    if (!name) return
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ campaign?: CampaignDetail }>(`/api/v1/campaigns/${encodeURIComponent(name)}${path}`, { method: "POST", body: body ?? {} })
      if (path === "/duplicate" && res.data?.campaign) return router.push(`/campaigns/${encodeURIComponent(res.data.campaign.name)}`)
      await load()
    } catch (e) {
      setError(message(e, t("error_try_again")))
    } finally {
      setBusy(false)
    }
  }

  async function submit() {
    const saved = dirty || !name ? await save() : name
    if (!saved || saved !== name) return
    await act("/submit")
  }

  async function remove() {
    if (!name || !window.confirm(t("confirm_delete"))) return
    try {
      await api(`/api/v1/campaigns/${encodeURIComponent(name)}`, { method: "DELETE" })
      router.push("/")
    } catch (e) {
      setError(message(e, t("error_try_again")))
    }
  }

  async function move(code: string, step: -1 | 1) {
    if (!name || !detail) return
    const codes = detail.plan.map(p => p.area_code)
    const i = codes.indexOf(code)
    const j = i + step
    if (j < 0 || j >= codes.length) return
    ;[codes[i], codes[j]] = [codes[j], codes[i]]
    try {
      const res = await api<{ campaign: CampaignDetail }>(`/api/v1/campaigns/${encodeURIComponent(name)}/woreda-order`, { method: "PUT", body: { codes } })
      if (res.data) setDetail(res.data.campaign)
    } catch (e) {
      setError(message(e, t("error_try_again")))
    }
  }

  async function recount() {
    await act("/recount")
    window.setTimeout(() => void load().catch(() => {}), 6000)
  }

  async function syncNow() {
    try {
      await api("/api/v1/campaign-areas/sync", { method: "POST", body: {} })
    } catch (e) {
      setError(message(e, t("error_try_again")))
    }
  }

  const byLanguage = useMemo(() => ({
    English: templates.filter(tp => tp.language === "English"),
    Amharic: templates.filter(tp => tp.language === "Amharic"),
  }), [templates])

  const title = name ? detail?.campaign_name || name : t("new_campaign")
  const status = detail?.status ?? "Draft"

  return (
    <div className="flex flex-col gap-5">
      <nav className="text-sm text-muted-foreground">
        <Link href="/" className="hover:underline">{t("campaigns")}</Link> › <span className="text-foreground">{title}</span>
      </nav>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-semibold">{title}</h1>
          <StatusBadge status={status} label={t(STATUS_KEY[status])} />
        </div>
        {savedAt && !dirty && <span className="flex items-center gap-1 text-sm text-success"><Check size={14} aria-hidden /> {t("draft_saved")} {date(savedAt, locale, true).split(", ").pop()}</span>}
        {dirty && <span className="text-sm text-muted-foreground">{t("unsaved")}</span>}
      </div>
      {detail?.workflow.reject_reason && (
        <p className="rounded-md bg-highlight-tint px-3 py-2 text-sm text-destructive">{t("rejected_reason_label")} {detail.workflow.reject_reason}</p>
      )}
      <ErrorNote message={error} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_20rem]">
        <fieldset disabled={!editable || busy} className="flex min-w-0 flex-col gap-5">
          <Card title={t("details")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label={t("campaign_name")}>
                <input className={inputClass} value={form.campaign_name} maxLength={140} onChange={e => set("campaign_name", e.target.value)} required />
              </Field>
              <Field label={t("purpose")}>
                <div className="flex rounded-md bg-muted p-1">
                  {(["Invitation", "Announcement"] as const).map(p => (
                    <button key={p} type="button" aria-pressed={form.purpose === p} onClick={() => set("purpose", p)} className={`flex-1 rounded px-3 py-1.5 text-sm ${form.purpose === p ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`}>
                      {t(p === "Invitation" ? "invitation" : "announcement")}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t("audience")}>
                <select className={inputClass} value={form.audience} onChange={e => set("audience", e.target.value as Form["audience"])}>
                  <option value="Farmers">{t("farmers")}</option>
                  <option value="Staff">{t("staff")}</option>
                  <option value="Participants">{t("participants")}</option>
                </select>
              </Field>
              <Field label={t("client_optional")}>
                <select className={inputClass} value={form.sponsor} onChange={e => set("sponsor", e.target.value)}>
                  <option value="">{t("no_client")}</option>
                  {sponsors.map(s => <option key={s.name} value={s.name}>{s.sponsor_name}</option>)}
                </select>
              </Field>
            </div>
          </Card>

          <Card
            title={t("message")}
            action={
              <Field label={t("max_sms_parts")}>
                <select className={inputClass} value={form.max_parts} onChange={e => set("max_parts", Number(e.target.value))}>
                  {[1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </Field>
            }
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {(["en", "am"] as const).map(key => {
                const language = key === "en" ? "English" : "Amharic"
                const text = key === "en" ? form.message_en : form.message_am
                const count = counts[key]
                const over = count ? count.parts > form.max_parts : false
                return (
                  <div key={key} className="flex flex-col gap-2">
                    <div className="text-sm font-medium">{t(key === "en" ? "english" : "amharic")}</div>
                    {editable && byLanguage[language].length > 0 && (
                      <div className="rounded-md bg-muted p-2 text-sm">
                        <div className="mb-1 text-xs text-muted-foreground">{t("saved_texts")} · {t("approved_templates")}</div>
                        {byLanguage[language].map(tp => (
                          <button key={tp.name} type="button" onClick={() => { set(key === "en" ? "message_en" : "message_am", tp.text); set(key === "en" ? "en_template" : "am_template", tp.name) }} className="block w-full rounded bg-card px-2 py-1.5 text-left hover:bg-secondary">
                            {tp.template_name}
                          </button>
                        ))}
                      </div>
                    )}
                    <textarea
                      lang={key}
                      rows={5}
                      maxLength={1000}
                      className={`${inputClass} ${over ? "border-destructive" : ""}`}
                      value={text}
                      onChange={e => { set(key === "en" ? "message_en" : "message_am", e.target.value); set(key === "en" ? "en_template" : "am_template", "") }}
                    />
                    <div className={`text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
                      {count ? `${number(count.characters, locale)} ${t("characters")} · ${count.parts} ${count.parts === 1 ? t("sms_part") : t("sms_parts")}` : "—"}
                      {over && ` · ${t("over_allowed", { max: form.max_parts })}`}
                    </div>
                    {editable && (
                      <div className="flex gap-3">
                        <Button onClick={() => set(key === "en" ? "message_en" : "message_am", `${text}${text && !text.endsWith(" ") ? " " : ""}{bot_link}`)}>
                          <Link2 size={14} aria-hidden /> {t("insert_bot_link")}
                        </Button>
                        <Link className="self-center text-sm text-primary-text hover:underline" href={`/templates/new?language=${language}&text=${encodeURIComponent(text)}`}>{t("save_as_template")}</Link>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>

          <Card
            title={t("areas")}
            action={
              <span className="flex items-center gap-3 text-sm">
                {editable && <button type="button" onClick={syncNow} className="flex items-center gap-1 text-primary-text"><RefreshCw size={14} aria-hidden /> {t("sync_now")}</button>}
                <span className="text-muted-foreground">{t("last_synced")} {lastSync ? date(lastSync, locale, true) : "—"}</span>
              </span>
            }
          >
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field label={t("target_level")}>
                  <select className={inputClass} value={form.target_level} onChange={e => set("target_level", e.target.value as Form["target_level"])}>
                    <option value="Woreda">{t("woreda")}</option>
                    <option value="Zone">{t("zone")}</option>
                    <option value="Region">{t("region")}</option>
                  </select>
                </Field>
                {form.target_level !== "Region" && (
                  <Field label={t("region_filter")} hint={t("region_filter_hint")}>
                    <select className={inputClass} value={areaRegion} onChange={e => { setAreaRegion(e.target.value); setAreaZone("") }}>
                      <option value="">{t("all_regions")}</option>
                      {regions.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}
                    </select>
                  </Field>
                )}
                {form.target_level === "Woreda" && (
                  <Field label={t("zone")}>
                    <select className={inputClass} value={areaZone} onChange={e => setAreaZone(e.target.value)}>
                      <option value="">{t("all_zones")}</option>
                      {zoneOptions.map(a => <option key={a.code} value={a.code}>{a.name}</option>)}
                    </select>
                  </Field>
                )}
              </div>
              <AreaPick
                label={t("areas")}
                picked={form.areas}
                onChange={v => set("areas", v)}
                groups={[
                  { label: t("region"), options: regions },
                  ...(form.target_level !== "Region" ? [{ label: t("zones"), options: zoneOptions }] : []),
                  ...(form.target_level === "Woreda" ? [{ label: t("woredas"), options: woredaOptions }] : []),
                ]}
              />
            </div>
          </Card>

          {detail && detail.plan.length > 0 && (
            <Card title={t("wave_plan")}>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="py-2" /><th className="py-2">{t("areas")}</th><th className="py-2">{t("zone")}</th><th className="py-2">{t("region")}</th><th className="py-2">
                      {t("estimated_people")}
                      {detail.actions.can_recount && (
                        <button type="button" disabled={busy} onClick={() => void recount()} aria-label={t("recount_people")} title={t("recount_people")} className="ml-1 inline-flex align-middle text-primary-text"><RefreshCw size={12} aria-hidden /></button>
                      )}
                    </th><th className="py-2">{t("state")}</th></tr>
                </thead>
                <tbody>
                  {detail.plan.map((p, i) => (
                    <tr key={p.area_code} className="border-t border-border">
                      <td className="py-2 text-muted-foreground">
                        {detail.actions.can_reorder && (
                          <span className="mr-1 inline-flex">
                            <button type="button" aria-label="↑" disabled={i === 0} onClick={() => move(p.area_code, -1)}><ArrowUp size={14} /></button>
                            <button type="button" aria-label="↓" disabled={i === detail.plan.length - 1} onClick={() => move(p.area_code, 1)}><ArrowDown size={14} /></button>
                          </span>
                        )}
                        {p.wave_order}
                      </td>
                      <td className="py-2 font-semibold">{p.area}</td>
                      <td className="py-2">{p.zone_name ?? p.zone}</td>
                      <td className="py-2">{p.region_name ?? p.region}</td>
                      <td className="py-2">{p.estimated_people === null ? <span className="text-muted-foreground">{t("not_available")}</span> : number(p.estimated_people, locale)}</td>
                      <td className="py-2"><span className={`rounded px-2 py-0.5 text-xs ${p.state === "Sending" ? "bg-secondary text-primary-text" : "bg-muted text-muted-foreground"}`}>{t(p.state === "Sending" ? "sending" : p.state === "Done" ? "done" : "waiting")}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          <Card title={t("schedule")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field label={t("start_date_time")}>
                <input type="datetime-local" className={inputClass} value={form.start_time} onChange={e => set("start_time", e.target.value)} />
              </Field>
              <Field label={t("daily_cap")}>
                <input type="number" min={0} className={inputClass} value={form.daily_cap} onChange={e => set("daily_cap", e.target.value)} />
              </Field>
              <Field label={t("sending_hours")}>
                <span className="flex items-center gap-2">
                  <input type="time" className={inputClass} value={form.sending_from} onChange={e => set("sending_from", e.target.value)} />–
                  <input type="time" className={inputClass} value={form.sending_to} onChange={e => set("sending_to", e.target.value)} />
                </span>
              </Field>
            </div>
          </Card>

          {detail && !detail.actions.can_edit && ["Running", "Paused", "Completed", "Cancelled"].includes(detail.status) && name && (
            <CampaignStatistics name={name} />
          )}
        </fieldset>

        <aside className="flex flex-col gap-5">
          <Card title={t("qr_code")}>
            <div className="flex flex-col gap-3 text-sm">
              <Field label={t("bot_link")}>
                <input className={inputClass} value={form.bot_link} disabled={!editable} placeholder={detail?.bot_link_in_use ?? ""} onChange={e => set("bot_link", e.target.value)} />
              </Field>
              {qr ? (
                <div className="flex justify-center rounded-md bg-muted p-4">
                  {/* The SVG is made by the backend's QR library from the campaign's own link. */}
                  <div className="h-40 w-40 bg-white [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr.svg }} />
                </div>
              ) : (
                <div className="rounded-md bg-muted p-6 text-center text-muted-foreground">—</div>
              )}
              <p className="text-xs text-muted-foreground">{t("qr_hint")}</p>
              {qr && name && (
                <div className="flex gap-2">
                  <a className="flex flex-1 items-center justify-center gap-1 rounded-md border border-border py-2" href={`/api/v1/campaigns/${encodeURIComponent(name)}/qr/download?kind=png`}><Download size={14} aria-hidden /> {t("download_png")}</a>
                  <a className="flex flex-1 items-center justify-center gap-1 rounded-md border border-border py-2" href={`/api/v1/campaigns/${encodeURIComponent(name)}/qr/download?kind=svg`}><Download size={14} aria-hidden /> {t("download_svg")}</a>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex flex-col gap-2">
              {editable && <Button onClick={() => void save()} disabled={busy}>{busy ? t("saving") : t("save_draft")}</Button>}
              {(name === null ? canCreate : detail?.actions.can_submit) && (
                <Button variant="primary" onClick={() => void submit()} disabled={busy}><Send size={14} aria-hidden /> {t("submit_for_approval")}</Button>
              )}
              {detail && (detail.actions.can_approve || detail.actions.can_reject || detail.actions.cannot_approve_own) && (
                <Button variant="primary" onClick={() => setApproving(true)}>{t("review")}</Button>
              )}
              {detail?.actions.can_pause && <Button onClick={() => void act("/pause")}>{t("pause")}</Button>}
              {detail?.actions.can_resume && <Button onClick={() => void act("/resume")}>{t("resume")}</Button>}
              {detail?.actions.can_cancel && <Button variant="danger" onClick={() => void act("/cancel", undefined, t("confirm_cancel"))}>{t("cancel_campaign")}</Button>}
              {detail?.actions.can_duplicate && <Button onClick={() => void act("/duplicate")}>{t("duplicate")}</Button>}
              {detail?.actions.can_delete && <Button variant="ghost" onClick={() => void remove()}>{t("delete")}</Button>}
            </div>
          </Card>
        </aside>
      </div>

      {approving && detail && (
        <ApproveDialog
          detail={detail}
          isApprover={isApprover}
          onClose={() => setApproving(false)}
          onDone={async () => { setApproving(false); await load() }}
        />
      )}
    </div>
  )
}

function AreaPick({
  label,
  groups,
  picked,
  onChange,
}: {
  label: string
  groups: { label: string; options: { code: string; name: string }[] }[]
  picked: string[]
  onChange: (value: string[]) => void
}) {
  const names = new Map(groups.flatMap(g => g.options.map(o => [o.code, o.name])))
  return (
    <div className="flex flex-col gap-2 text-sm">
      <span className="font-medium">{label}</span>
      <div className="flex flex-wrap gap-2 rounded-md border border-border p-2">
        {picked.map(code => (
          <span key={code} className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 text-primary-text">
            {names.get(code) ?? code}
            <button type="button" aria-label={`× ${names.get(code) ?? code}`} onClick={() => onChange(picked.filter(c => c !== code))}>×</button>
          </span>
        ))}
        {groups.map(g => (
          <select
            key={g.label}
            className="min-w-36 flex-1 bg-transparent outline-none"
            value=""
            onChange={e => e.target.value && onChange([...picked, e.target.value])}
            aria-label={g.label}
          >
            <option value="">+ {g.label}</option>
            {g.options.filter(o => !picked.includes(o.code)).map(o => <option key={o.code} value={o.code}>{o.name}</option>)}
          </select>
        ))}
      </div>
    </div>
  )
}
