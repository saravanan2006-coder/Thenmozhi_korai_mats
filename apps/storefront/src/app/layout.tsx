import type { Metadata, Viewport } from 'next'
import { Inter, Noto_Sans_Tamil, Poppins } from 'next/font/google'
import type { ReactElement, ReactNode } from 'react'
import { BRAND } from '@tkm/shared'
import { SiteFooter, SiteHeader } from '@/components/site-chrome'
import { SITE_COPY } from '@/content/site'
import './globals.css'

/*
 * Fonts are downloaded at build time and served from our own origin by
 * next/font. No request ever goes to Google from a visitor's browser.
 */
const bodyFont = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-body',
})

const headingFont = Poppins({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
  variable: '--font-heading',
})

const tamilFont = Noto_Sans_Tamil({
  subsets: ['tamil'],
  weight: ['400', '600'],
  display: 'swap',
  variable: '--font-tamil',
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: `${BRAND.name} — ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    'Korai mats in standard sizes or cut to your measurements. Delivered across India. Pay by UPI or cash on delivery.',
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
    <html
      lang="en-IN"
      className={`${bodyFont.variable} ${headingFont.variable} ${tamilFont.variable}`}
    >
      <body className="min-h-dvh antialiased">
        {/* Keyboard users reach the content without tabbing through navigation. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-navy focus:px-4 focus:py-2 focus:text-cream"
        >
          {SITE_COPY.skipToContent}
        </a>

        <SiteHeader />

        <main id="main">{children}</main>

        <SiteFooter />
      </body>
    </html>
  )
}
