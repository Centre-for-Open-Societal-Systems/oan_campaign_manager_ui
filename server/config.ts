// Server-side settings, read from the environment once per process. Everything that
// differs between environments lives here; the rest of the code never reads
// process.env directly. See .env.example for the full list.

function optional(name: string, fallback: string): string {
  const value = process.env[name]?.trim()
  return value ? value : fallback
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is not set`)
  return value
}

function flag(name: string, fallback: boolean): boolean {
  const value = process.env[name]?.trim().toLowerCase()
  if (!value) return fallback
  return !["0", "false", "no", "off"].includes(value)
}

const trimSlash = (value: string) => value.replace(/\/+$/, "")

/** The roles of the OAN Campaigns app. Any one of them opens the portal. */
export const CAMPAIGN_ROLES = ["Campaign Manager", "Campaign Approver", "Campaign Viewer", "System Manager"] as const
export type CampaignRole = (typeof CAMPAIGN_ROLES)[number]

const authEnabled = flag("AUTH_ENABLED", true)
/** Built-in sample API for UI work; refused unless auth is off and not in production. */
const apiMock = flag("CAMPAIGNS_API_MOCK", false) && !authEnabled && process.env.NODE_ENV !== "production"

export const config = {
  campaignsApi: {
    /** Serve built-in sample answers instead of calling the backend. */
    mock: apiMock,
    /** Base URL of the oan_campaigns site (cluster-internal), without /api. */
    get url() {
      return apiMock ? "" : trimSlash(required("CAMPAIGNS_API_URL"))
    },
    /** Frappe site name, sent as X-Frappe-Site-Name when the URL is not the site's own host. */
    siteName: optional("CAMPAIGNS_SITE_NAME", ""),
    /** Seconds to wait for the backend. */
    timeoutMs: Math.max(1, Number(process.env.CAMPAIGNS_API_TIMEOUT_SECONDS) || 20) * 1000,
  },

  auth: {
    /** Off only for local UI work; every route is open when false. */
    enabled: authEnabled,
    /** The registry's IAM (staff portal API). */
    get iamUrl() {
      return trimSlash(required("IAM_URL"))
    },
    /** IAM login provider; empty: discovered (server/auth/login-provider.ts). */
    loginProviderId: optional("LOGIN_PROVIDER_ID", ""),
    /** Keycloak client (= IAM application mnemonic) holding the campaign roles. */
    clientId: optional("CAMPAIGNS_CLIENT_ID", "oan-campaigns-ui"),
    /** Domain IAM scopes its session cookies to; logout clears them there. */
    cookieDomain: optional("COOKIE_DOMAIN", ""),
    /** Keycloak's end-session endpoint and IAM's client id, for logout when IAM cannot. */
    oidcLogoutUrl: optional("OIDC_LOGOUT_URL", ""),
    oidcClientId: optional("OIDC_CLIENT_ID", ""),
    /** How long a validated session is trusted before IAM is asked again. */
    sessionTtlMs: Math.max(5, Number(process.env.SESSION_CACHE_SECONDS) || 60) * 1000,
  },

  /** Public origin of this portal: login return URLs and the CSRF origin check. */
  get publicUrl() {
    return trimSlash(required("PUBLIC_URL"))
  },
  /** Link shown in the header; empty hides it. */
  staffPortalUrl: trimSlash(optional("STAFF_PORTAL_URL", "")),
}
