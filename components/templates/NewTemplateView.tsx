"use client"
// New template, as in Figma: name and language, the text with a live count and the bot
// link, a preview, and Save draft or Submit for approval.
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Check, Link2, Send } from "lucide-react"
import { api, ApiError } from "@/lib/api/client"
import type { MessageMeasure, Template } from "@/lib/api/types"
import { Button, Card, ErrorNote, Field, inputClass } from "@/components/ui/primitives"

export function NewTemplateView() {
  const t = useTranslations()
  const router = useRouter()
  const params = useSearchParams()
  const [name, setName] = useState("")
  const [language, setLanguage] = useState<"English" | "Amharic">(params.get("language") === "Amharic" ? "Amharic" : "English")
  const [text, setText] = useState(params.get("text") ?? "")
  const [count, setCount] = useState<MessageMeasure | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      api<MessageMeasure & { text?: string }>("/api/v1/campaign-messages/count", { method: "POST", body: { text } })
        .then(r => setCount(r.data ?? null))
        .catch(() => setCount(null))
    }, 300)
    return () => clearTimeout(timer)
  }, [text])

  async function save(submit: boolean) {
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ template: Template }>("/api/v1/campaign-templates", { method: "POST", body: { template_name: name, language, text } })
      if (submit && res.data) await api(`/api/v1/campaign-templates/${encodeURIComponent(res.data.template.name)}/submit`, { method: "POST", body: {} })
      router.push("/templates")
    } catch (e) {
      if (e instanceof ApiError) {
        const detail = Object.values(e.details ?? {})[0]
        setError(typeof detail === "string" ? `${e.message}: ${detail}` : e.message)
      } else setError(t("error_try_again"))
    } finally {
      setBusy(false)
    }
  }

  const preview = text.replaceAll("{bot_link}", "https://bot.example.invalid/start")
  return (
    <div className="flex flex-col gap-5">
      <nav className="text-sm text-muted-foreground"><Link href="/templates" className="hover:underline">{t("templates")}</Link> › <span className="text-foreground">{t("new_template")}</span></nav>
      <h1 className="text-3xl font-semibold">{t("new_template")}</h1>
      <ErrorNote message={error} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-5">
          <Card title={t("details")}>
            <div className="flex flex-col gap-4">
              <Field label={t("template_name")} hint={t("template_name_hint")}>
                <input className={inputClass} value={name} maxLength={140} onChange={e => setName(e.target.value)} />
              </Field>
              <Field label={t("language")}>
                <div className="flex w-fit rounded-md bg-muted p-1">
                  {(["English", "Amharic"] as const).map(l => (
                    <button key={l} type="button" aria-pressed={language === l} onClick={() => setLanguage(l)} className={`rounded px-4 py-1.5 text-sm ${language === l ? "bg-card font-medium shadow-sm" : "text-muted-foreground"}`}>
                      {t(l === "English" ? "english" : "amharic")}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </Card>
          <Card title={t("template_text")}>
            <div className="flex flex-col gap-2">
              <textarea rows={5} maxLength={1000} lang={language === "English" ? "en" : "am"} className={inputClass} value={text} onChange={e => setText(e.target.value)} />
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                {count && count.parts <= 1 && <Check size={12} aria-hidden />}
                {count ? `${count.characters} ${t("characters")} · ${count.parts} ${count.parts === 1 ? t("sms_part") : t("sms_parts")}` : "—"}
              </div>
              <p className="text-xs text-muted-foreground">{t("template_text_hint")}</p>
              <Button className="w-fit" onClick={() => setText(`${text}${text && !text.endsWith(" ") ? " " : ""}{bot_link}`)}><Link2 size={14} aria-hidden /> {t("insert_bot_link")}</Button>
            </div>
          </Card>
          <Card title={t("preview")} subtitle={t("preview_note")}>
            <p className="max-w-md rounded-lg bg-muted p-3 text-sm" lang={language === "English" ? "en" : "am"}>{preview || "—"}</p>
          </Card>
        </div>
        <aside className="flex flex-col gap-5">
          <Card title={t("save_process")}>
            <ol className="flex flex-col gap-3 text-sm">
              {([["save_draft", "step_draft_body"], ["submit_for_approval", "step_submit_body"], ["approved", "step_approved_body"]] as const).map(([title, body], i) => (
                <li key={title} className="flex gap-3">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${i === 0 ? "bg-primary text-white" : "bg-secondary text-primary-text"}`}>{i + 1}</span>
                  <span><span className="font-medium">{t(title)}</span><br /><span className="text-muted-foreground">{t(body)}</span></span>
                </li>
              ))}
            </ol>
          </Card>
          <Card>
            <div className="flex flex-col gap-2">
              <Button disabled={busy || !name.trim() || !text.trim()} onClick={() => void save(false)}>{t("save_draft")}</Button>
              <Button variant="primary" disabled={busy || !name.trim() || !text.trim()} onClick={() => void save(true)}><Send size={14} aria-hidden /> {t("submit_for_approval")}</Button>
              <Link href="/templates" className="text-center text-sm text-primary-text hover:underline">{t("cancel")}</Link>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
