// English and Amharic, as in the Figma design. Afaan Oromo comes later.
export const LOCALES = ["en", "am"] as const
export type Locale = (typeof LOCALES)[number]
export const LOCALE_COOKIE = "NEXT_LOCALE"

export function toLocale(value: string | undefined | null, fallback: Locale = "en"): Locale {
  return (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : fallback
}
