"use client"
// The "Approve campaign" dialog from Figma: maker and submission time, the size estimate,
// both messages read-only, the wave plan count, the maker-cannot-approve note, and the
// rejection reason (required to reject).
import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Lock, X } from "lucide-react"
import { api, ApiError } from "@/lib/api/client"
import type { CampaignDetail } from "@/lib/api/types"
import { date, number } from "@/lib/format"
import { Button, ErrorNote } from "@/components/ui/primitives"

export function ApproveDialog({ detail, isApprover, onClose, onDone }: { detail: CampaignDetail; isApprover: boolean; onClose: () => void; onDone: () => void }) {
  const t = useTranslations()
  const locale = useLocale()
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const path = `/api/v1/campaigns/${encodeURIComponent(detail.name)}`

  async function decide(kind: "approve" | "reject") {
    setBusy(true)
    setError(null)
    try {
      await api(`${path}/${kind}`, { method: "POST", body: kind === "reject" ? { reason } : {} })
      onDone()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("error_try_again"))
    } finally {
      setBusy(false)
    }
  }

  const e = detail.estimate
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="approve-title" className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-black/30 p-8">
      <div className="w-full max-w-2xl rounded-lg bg-card shadow-xl">
        <header className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <h2 id="approve-title" className="text-lg font-semibold">{t("approve_campaign")}</h2>
            <p className="text-sm text-muted-foreground">{detail.campaign_name}</p>
          </div>
          <button type="button" aria-label={t("close")} onClick={onClose}><X size={18} /></button>
        </header>
        <div className="flex flex-col gap-4 px-6 py-4 text-sm">
          <div className="flex gap-10">
            <div><div className="text-xs text-muted-foreground">{t("maker")}</div>{detail.workflow.maker}</div>
            <div><div className="text-xs text-muted-foreground">{t("submitted_on")}</div>{date(detail.workflow.submitted_on, locale, true)}</div>
          </div>
          <div>
            <div className="mb-2 font-medium">{t("size_summary")}</div>
            <div className="grid grid-cols-3 gap-3">
              <Stat label={t("zones_and_woredas")} value={`${detail.areas.zones.length} · ${detail.areas.woredas.length}`} />
              <Stat label={t("estimated_people")} value={number(e.estimated_people, locale)} />
              <Stat label={t("est_sms_parts_per_day")} value={number(e.est_sms_parts_per_day, locale)} />
            </div>
          </div>
          <div>
            <div className="mb-2 font-medium">{t("messages")}</div>
            <div className="grid grid-cols-2 gap-3">
              {(["en", "am"] as const).map(key => {
                const m = detail.messages[key]
                return (
                  <div key={key} className="rounded-md border border-border bg-background p-3">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1 font-medium"><Lock size={12} aria-hidden /> {t(key === "en" ? "english" : "amharic")}</span>
                      <span className="text-muted-foreground">{m.parts} {m.parts === 1 ? t("sms_part") : t("sms_parts")}</span>
                    </div>
                    <p lang={key}>{m.preview}</p>
                  </div>
                )
              })}
            </div>
          </div>
          <div>{e.woredas_in_plan} {t("woredas_in_plan")}</div>
          {detail.actions.cannot_approve_own && <p className="rounded-md bg-accent-tint px-3 py-2 text-warning">{t("cannot_approve_own")}</p>}
          {isApprover && detail.actions.can_reject && (
            <label className="flex flex-col gap-1">
              <span className="font-medium">{t("reject_reason")} <span className="ml-1 rounded bg-highlight-tint px-1.5 text-xs text-destructive">{t("required")}</span></span>
              <textarea rows={3} maxLength={1000} value={reason} onChange={ev => setReason(ev.target.value)} className="rounded-md border border-primary p-2" />
            </label>
          )}
          <ErrorNote message={error} />
        </div>
        <footer className="flex justify-end gap-2 border-t border-border bg-background px-6 py-3">
          <Button onClick={onClose}>{t("cancel")}</Button>
          {detail.actions.can_reject && <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => void decide("reject")}>× {t("reject")}</Button>}
          {detail.actions.can_approve && <Button variant="primary" disabled={busy} onClick={() => void decide("approve")}>{t("approve")}</Button>}
        </footer>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-secondary p-3">
      <div className="text-xs text-primary-text">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  )
}
