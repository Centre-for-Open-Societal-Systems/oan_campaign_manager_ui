"use client"
// Templates, as in Figma: language filter and status chips, the list, and a details panel
// with the actions the caller may take (submit a draft, approve or reject a submitted one).
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Info } from "lucide-react"
import { api, ApiError } from "@/lib/api/client"
import type { Template } from "@/lib/api/types"
import { date } from "@/lib/format"
import { Button, Chip, ErrorNote, LabelledSelect, StatusBadge } from "@/components/ui/primitives"

const STATUS_KEY = { Draft: "draft", Submitted: "submitted", Approved: "approved" } as const

export function TemplatesView({ isManager, isApprover }: { isManager: boolean; isApprover: boolean }) {
  const t = useTranslations()
  const locale = useLocale()
  const [language, setLanguage] = useState("")
  const [status, setStatus] = useState<"" | Template["status"]>("")
  const [all, setAll] = useState<Template[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await api<{ templates: Template[] }>("/api/v1/campaign-templates", { query: { language: language || undefined, page_size: 100 } })
    setAll(res.data?.templates ?? [])
  }, [language])

  useEffect(() => {
    // load() sets state only after its fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch(() => setError(t("error_try_again")))
  }, [load, t])

  const shown = status ? all.filter(tp => tp.status === status) : all
  const count = (s: Template["status"]) => all.filter(tp => tp.status === s).length
  const current = all.find(tp => tp.name === selected) ?? null

  async function act(kind: "submit" | "approve" | "reject") {
    if (!current) return
    setError(null)
    try {
      await api(`/api/v1/campaign-templates/${encodeURIComponent(current.name)}/${kind}`, { method: "POST", body: {} })
      await load()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("error_try_again"))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold">{t("templates")}</h1>
          <p className="text-sm text-muted-foreground">{t("template_pick_note")}</p>
        </div>
        {isManager && <Link href="/templates/new" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">+ {t("new_template")}</Link>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <LabelledSelect label={t("language")} value={language} onChange={e => setLanguage(e.target.value)}>
          <option value="">{t("all")}</option>
          <option value="English">{t("english")}</option>
          <option value="Amharic">{t("amharic")}</option>
        </LabelledSelect>
        <Chip active={!status} count={all.length} onClick={() => setStatus("")}>{t("all")}</Chip>
        {(["Draft", "Submitted", "Approved"] as const).map(s => (
          <Chip key={s} active={status === s} count={count(s)} onClick={() => setStatus(s)}>{t(STATUS_KEY[s])}</Chip>
        ))}
      </div>
      <ErrorNote message={error} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_20rem]">
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr><th className="px-4 py-3">{t("name")}</th><th className="px-4 py-3">{t("language")}</th><th className="px-4 py-3">{t("text")}</th><th className="px-4 py-3">{t("status")}</th><th className="px-4 py-3">{t("last_changed")}</th></tr>
            </thead>
            <tbody>
              {shown.map(tp => (
                <tr key={tp.name} onClick={() => setSelected(tp.name)} className={`cursor-pointer border-t border-border ${selected === tp.name ? "bg-secondary" : "hover:bg-background"}`}>
                  <td className="px-4 py-3 font-semibold">{tp.template_name}</td>
                  <td className="px-4 py-3">{t(tp.language === "English" ? "english" : "amharic")}</td>
                  <td className="max-w-64 truncate px-4 py-3 text-muted-foreground" lang={tp.language === "English" ? "en" : "am"}>{tp.text}</td>
                  <td className="px-4 py-3"><StatusBadge status={tp.status} label={t(STATUS_KEY[tp.status])} /></td>
                  <td className="px-4 py-3 text-muted-foreground">{date(tp.last_changed, locale)}</td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">{t("nothing_matches")}</td></tr>}
            </tbody>
          </table>
        </div>
        {current && (
          <aside className="flex flex-col gap-3 self-start rounded-lg border border-border bg-card p-5 text-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t("template_details")}</h2>
              <StatusBadge status={current.status} label={t(STATUS_KEY[current.status])} />
            </div>
            <div><div className="text-xs text-muted-foreground">{t("name")}</div>{current.template_name}</div>
            <div><div className="text-xs text-muted-foreground">{t("language")}</div>{t(current.language === "English" ? "english" : "amharic")}</div>
            {current.submitted_by && (
              <div><div className="text-xs text-muted-foreground">{t("submitted_by")}</div>{current.submitted_by}<div className="text-xs text-muted-foreground">{date(current.submitted_on, locale, true)}</div></div>
            )}
            <div>
              <div className="text-xs text-muted-foreground">{t("text")}</div>
              <p className="rounded-md bg-muted p-3" lang={current.language === "English" ? "en" : "am"}>{current.text}</p>
              <div className="mt-1 text-xs text-muted-foreground">{current.characters} {t("characters")} · {current.sms_parts} {t("sms_parts")}</div>
            </div>
            <p className="flex gap-1 text-xs text-muted-foreground"><Info size={14} aria-hidden /> {t("template_edit_note")}</p>
            <div className="flex gap-2">
              {isManager && current.status === "Draft" && <Button variant="primary" className="flex-1" onClick={() => void act("submit")}>{t("submit_for_approval")}</Button>}
              {isApprover && current.status === "Submitted" && (
                <>
                  <Button className="flex-1" onClick={() => void act("reject")}>{t("reject")}</Button>
                  <Button variant="primary" className="flex-1" onClick={() => void act("approve")}>{t("approve")}</Button>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
