// A stub of the registry IAM, for the local stack only. It answers the four calls the
// portal makes, and signs test users in against the real OAN Campaigns backend
// (oan_auth_service's /api/v1/auth/login), so the access token the portal forwards is one
// the backend accepts.
//
//   GET  /auth/get_login_providers              -> one provider
//   POST /auth/start_authentication_transaction -> URL of this stub's sign-in page
//   GET  /login, POST /login                     -> pick a test user; sets X-Access-Token
//   GET  /auth/get_user_profile                  -> name and client roles of the token's user
//   GET  /auth/logout                            -> clears the cookies, back to the portal
//
// Passwords come from the local-secrets volume; nothing secret is printed or logged.
import { createServer } from "node:http"
import { readFileSync } from "node:fs"

const PUBLIC = process.env.IAM_PUBLIC_URL ?? "http://localhost:8410"
const BACKEND = process.env.BACKEND_URL ?? "http://backend:8000"
const SITE = process.env.SITE ?? "campaigns.example.invalid"
const CLIENT_ID = process.env.CLIENT_ID ?? "oan-campaigns-ui"
const PASSWORD = () => readFileSync("/run/local/user_password", "utf8").trim()
const USERS = [
  ["manager@campaigns.example.invalid", "Hana Tesfaye — Campaign Manager"],
  ["manager2@campaigns.example.invalid", "Abebe Kebede — Campaign Manager"],
  ["approver@campaigns.example.invalid", "Selam Bekele — Campaign Approver"],
  ["viewer@campaigns.example.invalid", "Dawit Alemu — Campaign Viewer"],
  ["admin@campaigns.example.invalid", "Meron Haile — System Manager"],
]
const CAMPAIGN_ROLES = ["Campaign Manager", "Campaign Approver", "Campaign Viewer", "System Manager"]
/** token -> profile, filled at sign-in (the stub keeps no other state). */
const profiles = new Map()

const html = (res, body) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" })
  res.end(`<!doctype html><meta charset="utf-8"><title>Test sign-in</title><body style="font-family:sans-serif;max-width:32rem;margin:4rem auto">${body}</body>`)
}
const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" })
  res.end(JSON.stringify(body))
}
const cookie = (req, name) =>
  (req.headers.cookie ?? "").split(/;\s*/).find(c => c.startsWith(`${name}=`))?.slice(name.length + 1)
const escape = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
const safeReturn = v => (v && /^https?:\/\/localhost(:\d+)?\//.test(v) ? v : "http://localhost:3410/")

/** The token's own expiry (the "exp" claim); the signature is the backend's to check. */
function expired(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"))
    return typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

async function body(req) {
  let data = ""
  for await (const chunk of req) data += chunk
  return new URLSearchParams(data)
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, PUBLIC)
  try {
    if (url.pathname === "/auth/get_login_providers") return json(res, 200, { loginProviders: [{ id: 1, name: "Test sign-in" }] })

    if (url.pathname === "/auth/start_authentication_transaction" && req.method === "POST") {
      const login = new URL("/login", PUBLIC)
      login.searchParams.set("return", safeReturn(url.searchParams.get("redirect_uri")))
      return json(res, 200, { redirectUrl: login.toString() })
    }

    if (url.pathname === "/login" && req.method === "GET") {
      const back = escape(safeReturn(url.searchParams.get("return")))
      const options = USERS.map(([email, label]) => `<label style="display:block;margin:.5rem 0"><input type="radio" name="usr" value="${email}" required> ${escape(label)}</label>`).join("")
      return html(res, `<h1>Test sign-in</h1><p>Local stack only. Pick a test user.</p><form method="post" action="/login"><input type="hidden" name="return" value="${back}">${options}<button type="submit" style="margin-top:1rem">Sign in</button></form>`)
    }

    if (url.pathname === "/login" && req.method === "POST") {
      const form = await body(req)
      const usr = form.get("usr")
      if (!USERS.some(([email]) => email === usr)) return html(res, "<p>Unknown test user.</p>")
      const answer = await fetch(`${BACKEND}/api/v1/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", "x-frappe-site-name": SITE },
        body: JSON.stringify({ usr, pwd: PASSWORD() }),
      })
      const result = await answer.json().catch(() => ({}))
      const data = result.data ?? result
      if (!answer.ok || !data.access_token) {
        console.log(`[iam-stub] sign-in refused for a test user: HTTP ${answer.status}`)
        return html(res, `<p>Sign-in refused by the backend (HTTP ${answer.status}).</p>`)
      }
      const roles = (Array.isArray(data.roles) ? data.roles : []).filter(r => CAMPAIGN_ROLES.includes(r))
      const name = USERS.find(([email]) => email === usr)[1].split(" — ")[0]
      profiles.set(data.access_token, { name, sub: usr, client_roles: { [CLIENT_ID]: roles } })
      res.writeHead(302, {
        location: safeReturn(form.get("return")),
        "set-cookie": [
          `X-Access-Token=${data.access_token}; Path=/; HttpOnly; SameSite=Lax`,
          `X-Session-Id=${Date.now().toString(36)}; Path=/; HttpOnly; SameSite=Lax`,
        ],
      })
      return res.end()
    }

    if (url.pathname === "/auth/get_user_profile") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer /, "") || cookie(req, "X-Access-Token")
      const profile = token && profiles.get(token)
      if (profile && expired(token)) {
        profiles.delete(token) // as the real IAM: an expired token is no session
        return json(res, 401, { error: "Session expired" })
      }
      return profile ? json(res, 200, profile) : json(res, 401, { error: "Not signed in" })
    }

    if (url.pathname === "/auth/logout") {
      const token = (req.headers.authorization ?? "").replace(/^Bearer /, "")
      if (token) profiles.delete(token)
      res.writeHead(302, {
        location: "http://localhost:3410/",
        "set-cookie": ["X-Access-Token=; Path=/; Max-Age=0", "X-Session-Id=; Path=/; Max-Age=0"],
      })
      return res.end()
    }

    json(res, 404, { error: "Not found" })
  } catch (error) {
    console.log(`[iam-stub] ${url.pathname} failed: ${error instanceof Error ? error.name : "error"}`)
    json(res, 502, { error: "Backend unavailable" })
  }
})

server.listen(8410, "0.0.0.0", () => console.log("[iam-stub] listening on 8410"))
