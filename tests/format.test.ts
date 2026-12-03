import { describe, expect, it } from "vitest"
import { date, month } from "@/lib/format"
import { startLabel } from "@/components/home/HomeView"

describe("billing months", () => {
  it("stay Gregorian in both languages", () => {
    expect(month("2026-11", "en")).toBe("Nov 2026")
    const am = month("2026-11", "am")
    expect(am).toContain("2026")
    expect(am).not.toContain("2019")
  })
})

describe("days", () => {
  it("show in the Ethiopian calendar in Amharic", () => {
    expect(date("2026-11-27T12:00:00Z", "am")).toContain("2019")
    expect(date("2026-11-27T12:00:00Z", "en")).toBe("27 Nov 2026")
  })
})

describe("start date on Home", () => {
  const approved = "2026-11-24T09:00:00Z"
  it("uses the start time when set", () => {
    expect(startLabel({ status: "Running", start_time: "2026-12-01T05:00:00Z", approved_on: approved }, "en", "Not started")).toBe("1 Dec 2026")
  })
  it("uses the approval for a campaign that has run without a start time", () => {
    for (const status of ["Running", "Paused", "Completed"] as const)
      expect(startLabel({ status, start_time: null, approved_on: approved }, "en", "Not started")).toBe("24 Nov 2026")
  })
  it("says Not started only before it runs", () => {
    for (const status of ["Draft", "Submitted", "Approved", "Rejected"] as const)
      expect(startLabel({ status, start_time: null, approved_on: status === "Approved" ? approved : null }, "en", "Not started")).toBe("Not started")
    expect(startLabel({ status: "Cancelled", start_time: null, approved_on: approved }, "en", "Not started")).toBe("—")
  })
})
