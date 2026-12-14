import Link from 'next/link'
import type { ReactElement } from 'react'
import { BRAND } from '@tkm/shared'
import { cn } from '@/lib/cn'
import { CONTACT, FOOTER_LINKS, NAV_LINKS } from '@/content/site'
import { Bag, Chat, Clock, Mail, MapPin, Phone } from './icons'

/**
 * The square brand mark. One orange tile with a navy initial: the only place
 * orange carries a letter, and navy-on-orange keeps WCAG AA intact.
 */
function BrandMark({ className }: { className?: string }): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange text-navy shadow-[inset_0_-2px_0_rgb(16_38_63_/_0.12)] ring-1 ring-orange-deep/40',
        className,
      )}
    >
      <span className="font-display text-xl font-bold leading-none">T</span>
    </span>
  )
}

export function SiteHeader(): ReactElement {
  return (
    <>
      {/* Thin statement bar. It scrolls away; the nav below it stays pinned. */}
      <div className="bg-navy text-cream">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center text-[0.68rem] font-semibold uppercase tracking-[0.16em] sm:gap-x-6 sm:px-6">
          <span>All-India delivery</span>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-orange" />
          <span>Pay by UPI</span>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-orange" />
          <span>Custom sizes to 6 × 4 ft</span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-sand bg-cream/90 backdrop-blur supports-[backdrop-filter]:bg-cream/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <Link href="/" className="group flex items-center gap-3 rounded-md">
            <BrandMark />
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl font-bold tracking-tight text-navy">
                Thenmozhi
              </span>
              <span className="mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-ink-muted">
                Korai mats
              </span>
            </span>
          </Link>

          <nav aria-label="Main" className="order-3 w-full sm:order-none sm:w-auto">
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-navy">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-6 items-center rounded-sm underline-offset-4 hover:underline hover:decoration-orange hover:decoration-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/cart"
                  className="inline-flex items-center gap-1.5 rounded-pill border border-navy/20 bg-white px-3.5 py-1.5 font-semibold text-navy transition-colors hover:border-navy/60 hover:bg-white"
                >
                  <Bag className="h-4 w-4" />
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
    </>
  )
}

export function SiteFooter(): ReactElement {
  const year = new Date().getFullYear()

  return (
    <footer className="weave-deep mt-24 text-cream">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.25fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3 rounded-md">
              <BrandMark />
              <span className="flex flex-col leading-none">
                <span className="font-display text-xl font-bold tracking-tight text-cream">
                  Thenmozhi
                </span>
                <span className="mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-cream/70">
                  Korai mats
                </span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/75">
              {BRAND.tagline}. Standard sizes or your own measurements, with the full price shown
              before payment.
            </p>
          </div>

          <nav aria-label="Footer">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/60">Browse</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-6 items-center rounded-sm text-cream/90 underline-offset-4 hover:text-cream hover:underline hover:decoration-orange hover:decoration-2"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/60">Talk to us</p>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <a
                  href={CONTACT.phoneHref}
                  className="inline-flex min-h-6 items-center gap-2.5 rounded-sm text-cream/90 underline-offset-4 hover:text-cream hover:underline hover:decoration-orange hover:decoration-2"
                >
                  <Phone className="h-4 w-4 shrink-0 text-cream/60" />
                  {CONTACT.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={CONTACT.whatsappHref}
                  className="inline-flex min-h-6 items-center gap-2.5 rounded-sm text-cream/90 underline-offset-4 hover:text-cream hover:underline hover:decoration-orange hover:decoration-2"
                >
                  <Chat className="h-4 w-4 shrink-0 text-cream/60" />
                  WhatsApp
                </a>
              </li>
              <li>
                <a
                  href={CONTACT.emailHref}
                  className="inline-flex min-h-6 items-center gap-2.5 break-all rounded-sm text-cream/90 underline-offset-4 hover:text-cream hover:underline hover:decoration-orange hover:decoration-2"
                >
                  <Mail className="h-4 w-4 shrink-0 text-cream/60" />
                  {CONTACT.email}
                </a>
              </li>
              <li className="inline-flex min-h-6 items-center gap-2.5 text-cream/80">
                <MapPin className="h-4 w-4 shrink-0 text-cream/60" />
                {CONTACT.city}
              </li>
              <li className="inline-flex min-h-6 items-center gap-2.5 text-cream/80">
                <Clock className="h-4 w-4 shrink-0 text-cream/60" />
                {CONTACT.hours}
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/60">
              Payment &amp; delivery
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
              <li>Pay by UPI from any UPI app.</li>
              <li>Delivery charges come from your pincode.</li>
              <li>Every payment reference is checked before dispatch.</li>
              <li>A Bill of Supply is issued when payment is confirmed.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-cream/15">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {year} {BRAND.name}. All rights reserved.
          </p>
          <p>Prices in Indian rupees.</p>
        </div>
      </div>
    </footer>
  )
}
