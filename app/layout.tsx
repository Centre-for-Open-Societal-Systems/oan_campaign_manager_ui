import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { NextIntlClientProvider } from "next-intl"
import { getLocale } from "next-intl/server"
import "@fontsource/noto-sans-ethiopic/400.css"
import "@fontsource/noto-sans-ethiopic/600.css"
import "./globals.css"

export const metadata: Metadata = {
  title: "OAN Campaigns",
  description: "Campaign Manager portal",
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    <html lang={locale} className={GeistSans.variable}>
      <body className="min-h-screen antialiased">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  )
}
