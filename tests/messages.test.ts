import { describe, expect, it } from "vitest"
import en from "@/messages/en.json"
import am from "@/messages/am.json"
import pending from "@/messages/am-pending.json"

describe("messages", () => {
  it("has an Amharic text for every English key, or lists it as pending", () => {
    const missing = Object.keys(en).filter(key => !(key in am)).sort()
    expect(missing).toEqual([...pending.keys].sort())
  })

  it("has no Amharic key that English lacks", () => {
    expect(Object.keys(am).filter(key => !(key in en))).toEqual([])
  })

  it("has no empty text", () => {
    for (const [key, value] of [...Object.entries(en), ...Object.entries(am)]) expect(value.trim(), key).not.toBe("")
  })
})

describe("placeholders", () => {
  // ICU arguments such as {max}; a quoted '{bot_link}' is literal text and is ignored here.
  const args = (text: string) => [...text.replace(/'[^']*'/g, "").matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()

  it("keeps the same placeholders in Amharic as in English", () => {
    for (const [key, value] of Object.entries(am)) {
      expect(args(value), key).toEqual(args((en as Record<string, string>)[key]))
    }
  })

  it("keeps a literal {bot_link} quoted wherever a hint shows it", () => {
    for (const [key, value] of [...Object.entries(en), ...Object.entries(am)]) {
      if (value.includes("{bot_link}")) expect(value, key).toContain("'{bot_link}'")
    }
  })
})
