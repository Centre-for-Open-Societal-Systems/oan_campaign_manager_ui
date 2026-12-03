import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const ME_URL = "http://campaigns.internal:8000/api/v1/auth/me"

function cookies(values: Record<string, string>) {
  return { get: (name: string) => (name in values ? { value: values[name] } : undefined) }
}

async function load() {
  vi.resetModules()
  return import("@/server/auth/session")
}

describe("session", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_ENABLED", "true")
    vi.stubEnv("CAMPAIGNS_API_URL", "http://campaigns.internal:8000")
    vi.stubEnv("CAMPAIGNS_SITE_NAME", "campaigns-service.example.invalid")
    vi.stubEnv("PUBLIC_URL", "https://campaigns.example.invalid")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("keeps only the campaign roles, in a fixed order", async () => {
    const { campaignRoles } = await load()
    expect(campaignRoles(["Campaign Viewer", "Other", "Campaign Manager"])).toEqual(["Campaign Manager", "Campaign Viewer"])
    expect(campaignRoles(undefined)).toEqual([])
  })

  it("is anonymous without the access cookie", async () => {
    const { checkSession } = await load()
    expect(await checkSession(cookies({}))).toEqual({ kind: "anonymous" })
  })

  it("lets in a user with a campaign role from auth/me and refuses one without", async () => {
    const { checkSession } = await load()
    const fetchMock = vi.spyOn(globalThis, "fetch")
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { user: "u1", first_name: "Test", last_name: "Approver", roles: ["Campaign Approver"] } })),
    )
    const ok = await checkSession(cookies({ "X-Access-Token": "token-a", "X-Session-Id": "s1" }))
    expect(ok).toEqual({ kind: "ok", user: { name: "Test Approver", sub: "u1", roles: ["Campaign Approver"] } })
    expect(fetchMock.mock.calls[0][0]).toBe(ME_URL)

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { user: "u2", first_name: "Other", roles: ["Messaging Viewer"] } })),
    )
    const refused = await checkSession(cookies({ "X-Access-Token": "token-b", "X-Session-Id": "s2" }))
    expect(refused.kind).toBe("forbidden")
  })

  it("treats an expired session as signed out and a backend outage as unavailable", async () => {
    const { checkSession } = await load()
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("", { status: 401 }))
    expect((await checkSession(cookies({ "X-Access-Token": "token-c" }))).kind).toBe("anonymous")
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("connect ECONNREFUSED"))
    expect((await checkSession(cookies({ "X-Access-Token": "token-d" }))).kind).toBe("unavailable")
  })

  it("returns only to same-origin paths", async () => {
    const { safeReturnPath } = await load()
    expect(safeReturnPath("/templates?x=1")).toBe("/templates?x=1")
    for (const bad of [null, "", "https://evil.example.invalid/", "//evil.example.invalid", "/\\evil"]) expect(safeReturnPath(bad)).toBe("/")
  })
})
