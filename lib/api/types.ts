// The shapes of the backend's answers that the screens read (the `data` of the envelope).
// They mirror the projections in oan_campaigns/rest/v1; the request paths and parameters
// are typed from the spec in ./schema.d.ts.

export const STATUSES = ["Draft", "Submitted", "Rejected", "Approved", "Running", "Paused", "Completed", "Cancelled"] as const
export type CampaignStatus = (typeof STATUSES)[number]

export type DeliveryTotals = { targeted: number; queued: number; sent: number; delivered: number; failed: number }

export type CampaignSummary = {
  name: string
  campaign_name: string
  status: CampaignStatus
  purpose: "Invitation" | "Announcement"
  audience: "Farmers" | "Staff" | "Participants"
  sponsor: string | null
  maker: string
  start_time: string | null
  /** When it was approved; without a start time it starts at the first wave run after that. */
  approved_on: string | null
  modified: string
  totals: DeliveryTotals
  zones: number
  woredas: number
}

export type CampaignList = { campaigns: CampaignSummary[]; status_counts: Record<CampaignStatus, number> }

export type Overview = {
  campaigns: number
  kpis: { active_campaigns: number; sms_delivered_this_month: number; failure_rate: number | null; new_bot_links: number }
  breakdown: Record<"targeted" | "no_phone" | "skipped" | "queued" | "sent" | "delivered" | "failed" | "expired", number>
  retries: { messages_retried: number; retried_share: number | null; total_attempts: number }
  failures: { failure_code: string; provider_status: string; count: number }[]
  daily: { day: string; queued: number; delivered: number }[]
}

export type Area = { code: string; name: string; level: "Region" | "Zone" | "Woreda"; parent: string | null; active: boolean }

export type Notification = {
  kind: "waiting_for_approval" | "started_sending" | "campaign_paused" | "campaign_rejected"
  campaign: string
  campaign_name: string
  at: string
  reason?: string
}

export type MessageMeasure = {
  language: string
  text: string
  template: string | null
  preview: string
  characters: number
  encoding: string
  size: number
  single_limit: number
  part_limit: number
  parts: number
}

export type PlanRow = {
  woreda_code: string
  woreda: string
  zone: string | null
  zone_name: string | null
  region: string | null
  region_name: string | null
  wave_order: number
  state: "Waiting" | "Sending" | "Done"
  estimated_people: number | null
  added_by_sync: boolean
}

export type CampaignDetail = {
  name: string
  campaign_name: string
  status: CampaignStatus
  purpose: "Invitation" | "Announcement"
  audience: "Farmers" | "Staff" | "Participants"
  sponsor: string | null
  bot_link: string | null
  bot_link_in_use: string | null
  max_parts: number
  messages: { en: MessageMeasure; am: MessageMeasure }
  start_time: string | null
  daily_cap: number | null
  sending_from: string | null
  sending_to: string | null
  areas: { region: string | null; zones: string[]; woredas: string[]; note: string | null; order_set_by_hand: boolean }
  plan: PlanRow[]
  estimate: {
    woredas_in_plan: number
    woredas_not_counted: number
    estimated_people: number
    sms_parts_per_person: number
    estimated_sms_parts: number
    daily_cap: number
    est_sms_parts_per_day: number
  }
  workflow: {
    maker: string
    submitted_on: string | null
    approver: string | null
    approved_on: string | null
    reject_reason: string | null
    ever_submitted: boolean
  }
  actions: Record<
    | "can_edit"
    | "can_submit"
    | "can_approve"
    | "can_reject"
    | "cannot_approve_own"
    | "can_pause"
    | "can_resume"
    | "can_cancel"
    | "can_delete"
    | "can_duplicate"
    | "can_reorder",
    boolean
  >
  modified: string
}

export type Template = {
  name: string
  template_name: string
  language: "English" | "Amharic"
  text: string
  status: "Draft" | "Submitted" | "Approved"
  characters: number
  sms_parts: number
  submitted_by: string | null
  submitted_on: string | null
  approved_by: string | null
  approved_on: string | null
  last_changed: string
}

export type UsageData = {
  rows: {
    month: string | null
    sponsor: string | null
    campaign: string | null
    campaign_name: string | null
    parts_sent: number
    parts_delivered: number
    delivery_rate: number | null
  }[]
  monthly: { month: string | null; parts_sent: number; parts_delivered: number }[]
  totals: { parts_sent: number; parts_delivered: number; delivery_rate: number | null }
}

export type Sponsor = { name: string; sponsor_name: string; registry_reference: string | null }
