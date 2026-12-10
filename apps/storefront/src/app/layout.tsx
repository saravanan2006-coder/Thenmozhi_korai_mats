import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import type { ReactElement, ReactNode } from 'react'
import { BRAND } from '@tkm/shared'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: `${BRAND.name} — ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description: BRAND.tagline,
  applicationName: BRAND.name,
  robots: {
    // A development build must never be indexed.
    index: process.env.NODE_ENV === 'production',
    follow: process.env.NODE_ENV === 'production',
  },
  openGraph: {
    type: 'website',
    siteName: BRAND.name,
    locale: 'en_IN',
    title: BRAND.name,
    description: BRAND.tagline,
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#10263F',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        {/* Keyboard users reach the content without tabbing through navigation. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-navy focus:px-4 focus:py-2 focus:text-cream"
        >
          Skip to content
        </a>

        <header className="border-b border-sand bg-cream">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
            <Link href="/" className="text-lg font-semibold tracking-tight text-navy">
              {BRAND.name}
            </Link>
            <span className="rounded-full border border-sand bg-white px-3 py-1 text-xs font-medium text-ink-muted">
              Development build
            </span>
          </div>
        </header>

        <main id="main">{children}</main>

        <footer className="mt-16 border-t border-sand bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-ink-muted">
            <p className="font-medium text-navy">{BRAND.name}</p>
            <p>{BRAND.tagline}.</p>
            <p>
              Prices are in Indian rupees. Delivery charges are shown before you pay.
            </p>
          </div>
        </footer>
      </body>
    </html>
  )
}
