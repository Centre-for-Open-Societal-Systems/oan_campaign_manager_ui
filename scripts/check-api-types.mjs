// CI check: lib/api/schema.d.ts must be what openapi-typescript writes from
// openapi/openapi_v1.yaml (the backend's spec, copied here when it changes).
import { execFileSync } from "node:child_process"
import { readFileSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const out = join(mkdtempSync(join(tmpdir(), "api-types-")), "schema.d.ts")
execFileSync("npx", ["openapi-typescript", "openapi/openapi_v1.yaml", "-o", out], { stdio: "ignore" })
if (readFileSync(out, "utf8") !== readFileSync("lib/api/schema.d.ts", "utf8")) {
  console.error("lib/api/schema.d.ts is out of date: run `npm run api:types` and commit the result.")
  process.exit(1)
}
console.log("API types match openapi/openapi_v1.yaml")
