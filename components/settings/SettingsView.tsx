"use client"
// Settings, as in Figma: sending defaults, registration events, people sources and the
// service account. System Manager only (the backend refuses everyone else). Secrets are
// write-only: the page shows whether each is set and sends a new value only when typed.
import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { api, ApiError } from "@/lib/api/client"
import { Button, Card, ErrorNote, Field, inputClass } from "@/components/ui/primitives"

type Settings = Record<string, string | number | boolean | null>
const SECRETS = ["event_token", "keycloak_client_secret", "master_data_token"] as const

export function SettingsView() {
  const t = useTranslations()
  const [values, setValues] = useState<Settings | null>(null)
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ settings: Settings }>("/api/v1/campaign-settings")
      .then(r => setValues(r.data?.settings ?? null))
      .catch(e => setError(e instanceof ApiError ? e.message : t("error_try_again")))
  }, [t])

  const set = (key: string, value: string | number | null) => { setValues(v => ({ ...(v ?? {}), [key]: value })); setSaved(false) }
  const text = (key: string) => (values?.[key] ?? "") as string

  async function save() {
    if (!values) return
    setBusy(true)
    setError(null)
    const body: Record<string, unknown> = {}
    for (const key of ["bot_link", "bot_services_url", "time_zone", "beneficiary_base_url", "da_base_url", "master_data_url", "master_data_api", "area_code_format", "keycloak_token_url", "keycloak_client_id", "farmers_event_campaign", "staff_event_campaign", "participants_event_campaign"]) {
      body[key] = values[key] || null
    }
    for (const key of ["daily_cap", "batch_size", "scheduler_interval_minutes", "http_timeout_seconds"]) if (values[key]) body[key] = Number(values[key])
    for (const key of ["sending_from", "sending_to"]) if (values[key]) body[key] = `${String(values[key]).slice(0, 5)}:00`
    for (const key of SECRETS) if (secrets[key]) body[key] = secrets[key]
    try {
      const res = await api<{ settings: Settings }>("/api/v1/campaign-settings", { method: "PATCH", body })
      setValues(res.data?.settings ?? values)
      setSecrets({})
      setSaved(true)
    } catch (e) {
      if (e instanceof ApiError) {
        const detail = Object.values(e.details ?? {})[0]
        setError(typeof detail === "string" ? `${e.message}: ${detail}` : e.message)
      } else setError(t("error_try_again"))
    } finally {
      setBusy(false)
    }
  }

  const input = (key: string, label: string, type = "text") => (
    <Field label={label}>
      <input type={type} className={inputClass} value={type === "time" ? text(key).slice(0, 5) : text(key)} onChange={e => set(key, e.target.value)} />
    </Field>
  )
  const secret = (key: (typeof SECRETS)[number], label: string) => (
    <Field label={<>{label} <span className="ml-1 text-xs font-normal text-muted-foreground">({values?.[`${key}_set`] ? t("set") : t("not_set")})</span></>} hint={`${t("secret_hint")} ${t("secret_keep_hint")}`}>
      <input type="password" autoComplete="new-password" className={inputClass} value={secrets[key] ?? ""} onChange={e => { setSecrets(s => ({ ...s, [key]: e.target.value })); setSaved(false) }} />
    </Field>
  )

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-semibold">{t("settings")}</h1>
          <p className="text-sm text-muted-foreground">{t("settings_subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          {saved && <span className="text-sm text-success">{t("saved")}</span>}
          <Button variant="primary" disabled={!values || busy} onClick={() => void save()}>{busy ? t("saving") : t("save")}</Button>
        </div>
      </div>
      <ErrorNote message={error} />
      {values && (
        <>
          <Card title={t("sending_section")} subtitle={t("campaign_default_note")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {input("bot_link", t("bot_link"))}
              {input("bot_services_url", t("bot_services_url"))}
              {input("daily_cap", t("daily_cap_per_campaign"), "number")}
              {input("sending_from", t("from"), "time")}
              {input("sending_to", t("to"), "time")}
              {input("time_zone", t("time_zone"))}
            </div>
          </Card>
          <Card title={t("registration_events")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {secret("event_token", t("registration_event_token"))}
              {input("farmers_event_campaign", t("always_on_farmers"))}
              {input("staff_event_campaign", t("always_on_staff"))}
              {input("participants_event_campaign", t("always_on_participants"))}
            </div>
          </Card>
          <Card title={t("people_sources")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {input("beneficiary_base_url", t("beneficiary_api_url"))}
              {input("da_base_url", t("da_backend_url"))}
              {input("master_data_url", t("master_data_url"))}
              <Field label={t("master_data_api")}>
                <select className={inputClass} value={text("master_data_api")} onChange={e => set("master_data_api", e.target.value)}>
                  <option value="Public catalogue">Public catalogue</option>
                  <option value="Geo API">Geo API</option>
                </select>
              </Field>
              <Field label={t("area_code_format")}>
                <select className={inputClass} value={text("area_code_format")} onChange={e => set("area_code_format", e.target.value)}>
                  <option value="Bare P-code">Bare P-code</option>
                  <option value="Level-prefixed unit id">Level-prefixed unit id</option>
                </select>
              </Field>
              {secret("master_data_token", t("master_data_token"))}
              {input("batch_size", t("batch_per_run"), "number")}
              {input("scheduler_interval_minutes", t("scheduler_interval"), "number")}
              {input("http_timeout_seconds", t("upstream_timeout"), "number")}
            </div>
          </Card>
          <Card title={t("service_account")}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {input("keycloak_token_url", t("token_url"))}
              {input("keycloak_client_id", t("client_id"))}
              {secret("keycloak_client_secret", t("client_secret"))}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
