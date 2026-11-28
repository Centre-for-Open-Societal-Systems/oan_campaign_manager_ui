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
