// Built-in sample answers for UI work without a backend (CAMPAIGNS_API_MOCK=1 with
// AUTH_ENABLED=false; never in production). Test data only. The answers use the
// backend's envelope, so the pages cannot tell the difference. Screens add their samples
// here as they are built.

function envelope(data: unknown, pagination?: unknown): Response {
  const body: Record<string, unknown> = { status: "success", message: "Sample", data, meta: { api_version: "v1" } }
  if (pagination) body.pagination = pagination
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  })
}

const EMPTY_PAGE = { page: 1, page_size: 20, total_count: 0, total_pages: 1, has_next: false, has_prev: false }

export function mockAnswer(method: string, segments: string[], search: string): Response {
  void search
  const [root, ...rest] = segments
  if (method === "GET" && root === "campaigns" && rest.length === 0) return envelope({ campaigns: [] }, EMPTY_PAGE)
  if (method === "GET" && root === "campaign-notifications") return envelope({ notifications: [], days: 30 })
  if (method === "GET" && root === "campaign-templates" && rest.length === 0)
    return envelope({ templates: [] }, EMPTY_PAGE)
  return new Response(
    JSON.stringify({ status: "error", code: "NOT_FOUND", message: "No sample for this call", details: {} }),
    { status: 404, headers: { "content-type": "application/json", "cache-control": "no-store" } },
  )
}
