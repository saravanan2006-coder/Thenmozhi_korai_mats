import Link from 'next/link'
import type { ReactElement } from 'react'
import { BRAND } from '@tkm/shared'
import { NAV_LINKS } from '@/content/site'

export function SiteHeader(): ReactElement {
  return (
    <header className="border-b border-sand bg-cream">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-4 sm:px-6">
        <Link href="/" className="flex flex-col leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-navy">
            THENMOZHI
          </span>
          <span className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-ink-muted">
            Korai mats
          </span>
        </Link>

        <nav aria-label="Main">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-navy">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-sm underline-offset-4 hover:underline hover:decoration-orange hover:decoration-2"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/cart"
                className="rounded-sm font-semibold underline decoration-orange decoration-2 underline-offset-4 hover:text-orange-ink"
              >
                Cart
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      {process.env.NODE_ENV !== 'production' && (
        <p className="border-t border-sand bg-white px-4 py-1.5 text-center text-xs font-medium text-ink-muted sm:px-6">
          Development build — prices shown are catalogue placeholders.
        </p>
      )}
    </header>
  )
}

export function SiteFooter(): ReactElement {
  const year = new Date().getFullYear()

  return (
    <footer className="mt-20 border-t border-sand bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-base font-bold text-navy">{BRAND.name}</p>
          <p className="mt-2 max-w-xs text-sm text-ink-muted">{BRAND.tagline}.</p>
        </div>

        <nav aria-label="Footer">
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Browse</p>
          <ul className="mt-3 space-y-2 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-navy underline-offset-4 hover:underline hover:decoration-orange hover:decoration-2"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">Delivery</p>
          <ul className="mt-3 space-y-2 text-sm text-ink-muted">
            <li>Delivered across India.</li>
            <li>Pay by UPI or cash on delivery.</li>
            <li>Prices in Indian rupees.</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-sand">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-ink-muted sm:px-6">
          © {year} {BRAND.name}. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
