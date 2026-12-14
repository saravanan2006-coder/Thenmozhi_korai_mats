import type { Metadata } from 'next'
import type { ReactElement, ReactNode } from 'react'
import { SiteFooter, SiteHeader } from '@/components/site-chrome'
import { SITE_COPY } from '@/content/site'
import { bodyFont, displayFont } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Thenmozhi Korai Mats',
    template: `%s | Thenmozhi Korai Mats`,
  },
  description:
    'Korai mats in standard sizes or cut to your measurements. Delivered across India. Pay by UPI.',
  applicationName: 'Thenmozhi Korai Mats',
  robots: {
    index: process.env.NODE_ENV === 'production',
    follow: process.env.NODE_ENV === 'production',
  },
} as Metadata

function RootLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <html
      lang="en-IN"
      className={`${bodyFont.variable} ${displayFont.variable} h-full`}
    >
      <body className="flex min-h-full flex-col bg-cream antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-navy focus:px-4 focus:py-2 focus:font-semibold focus:text-cream"
        >
          {SITE_COPY.skipToContent}
        </a>

        <SiteHeader />

        <main id="main" className="flex-1">
          {children}
        </main>

        <SiteFooter />
      </body>
    </html>
  )
}

export default RootLayout
