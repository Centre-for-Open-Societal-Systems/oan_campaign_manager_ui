import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

async function load() {
  vi.resetModules()
  return import("@/server/campaigns-api")
}

function input(over: Partial<{ method: string; segments: string[]; search: string; headers: Headers; body: ArrayBuffer | null; token: string | null }> = {}) {
  return {
    method: "GET",
    segments: ["campaigns"],
    search: "?page=1",
    headers: new Headers({ accept: "application/json", cookie: "X-Access-Token=secret-cookie" }),
    body: null,
    token: "user-token",
    ...over,
  }
}

describe("forward to the campaigns API", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_ENABLED", "true")
    vi.stubEnv("CAMPAIGNS_API_URL", "https://campaigns-api.example.invalid/")
    vi.stubEnv("CAMPAIGNS_SITE_NAME", "campaigns.example.invalid")
    vi.stubEnv("PUBLIC_URL", "https://campaigns.example.invalid")
    vi.stubEnv("IAM_URL", "https://iam.example.invalid")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("sends the user's token, the site name and no cookie", async () => {
    const { forward } = await load()
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response('{"status":"success"}', { status: 200, headers: { "content-type": "application/json", "set-cookie": "a=b" } }),
    )
    const res = await forward(input())
    expect(res.status).toBe(200)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("https://campaigns-api.example.invalid/api/v1/campaigns?page=1")
    const headers = new Headers(init.headers)
    expect(headers.get("authorization")).toBe("Bearer user-token")
    expect(headers.get("x-frappe-site-name")).toBe("campaigns.example.invalid")
    expect(headers.get("cookie")).toBeNull()
    expect(res.headers.get("set-cookie")).toBeNull()
    expect(res.headers.get("cache-control")).toBe("no-store")
  })

  it("forwards only the campaign paths", async () => {
    const { forward, validPath } = await load()
    const fetchMock = vi.spyOn(globalThis, "fetch")
    for (const segments of [["auth", "login"], ["method", "frappe.client.get_list"], [], ["campaigns", "../admin"]]) {
      expect((await forward(input({ segments }))).status).toBe(404)
    }
    expect(fetchMock).not.toHaveBeenCalled()
    expect(validPath(["campaign-templates", "Invitation EN, test", "submit"])).toBe(true)
  })

  it("refuses a state-changing call from another site", async () => {
    const { forward } = await load()
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 201 }))
    const body = new TextEncoder().encode("{}").buffer
    const cross = await forward(input({ method: "POST", body, headers: new Headers({ origin: "https://evil.example.invalid" }) }))
    expect(cross.status).toBe(403)
    const none = await forward(input({ method: "POST", body, headers: new Headers() }))
    expect(none.status).toBe(403)
    expect(fetchMock).not.toHaveBeenCalled()
    const same = await forward(input({ method: "POST", body, headers: new Headers({ origin: "https://campaigns.example.invalid", "content-type": "application/json" }) }))
    expect(same.status).toBe(201)
  })

  it("answers 401 without a token and 502 when the backend does not answer", async () => {
    const { forward } = await load()
    expect((await forward(input({ token: null }))).status).toBe(401)
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("timeout"))
    const res = await forward(input())
    expect(res.status).toBe(502)
    expect((await res.json()).code).toBe("BAD_GATEWAY")
  })

  it("serves samples in mock mode only with sign-in off", async () => {
    vi.stubEnv("AUTH_ENABLED", "false")
    vi.stubEnv("CAMPAIGNS_API_MOCK", "1")
    const { forward } = await load()
    const fetchMock = vi.spyOn(globalThis, "fetch")
    const res = await forward(input({ token: null }))
    expect(res.status).toBe(200)
    expect((await res.json()).data).toEqual({ campaigns: [] })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
