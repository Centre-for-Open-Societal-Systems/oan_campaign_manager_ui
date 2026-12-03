// Numbers, dates and CSV for the screens. Dates show in Addis Ababa time. In Amharic a day is
// shown in the Ethiopian calendar, as the Figma Amharic screens do; billing months stay Gregorian.

export function number(value: number | null | undefined, locale: string): string {
  return new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-GB").format(value ?? 0)
}

export function percent(value: number | null | undefined, locale: string): string {
  if (value === null || value === undefined) return "—"
  return new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-GB", { style: "percent", maximumFractionDigits: 1 }).format(value)
}

export function date(value: string | null | undefined, locale: string, withTime = false): string {
  if (!value) return ""
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Addis_Ababa" }
  if (withTime) Object.assign(options, { hour: "2-digit", minute: "2-digit", hour12: false })
  const tag = locale === "am" ? "am-ET-u-ca-ethiopic" : "en-GB"
  return new Intl.DateTimeFormat(tag, options).format(new Date(value))
}

/** A billing month (YYYY-MM). Usage is counted per Gregorian month, so the label stays in the
 * Gregorian calendar in both languages (in Amharic with Amharic month names); an Ethiopian month
 * name would cover different days than the figures. */
export function month(value: string | null | undefined, locale: string): string {
  if (!value) return ""
  const [y, m] = value.split("-").map(Number)
  const tag = locale === "am" ? "am-ET-u-ca-gregory" : "en-GB"
  return new Intl.DateTimeFormat(tag, { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, (m || 1) - 1, 15)))
}

/** A CSV cell; text a spreadsheet would read as a formula gets a leading quote. */
function cell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function downloadCsv(filename: string, header: string[], rows: unknown[][]): void {
  const csv = [header, ...rows].map(line => line.map(cell).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
