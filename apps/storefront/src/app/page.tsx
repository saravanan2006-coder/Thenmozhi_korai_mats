import type { Metadata } from 'next'
import type { ReactElement } from 'react'
import { BRAND } from '@tkm/shared'

export const metadata: Metadata = {
  title: 'Coming soon',
  description: BRAND.tagline,
}

/**
 * Phase 2 shell. The catalogue, product pages and checkout arrive with the
 * design system (Phase 3) and the commerce flows (Phase 4). This page is
 * deliberately honest: no invented prices, no reviews, no countdowns.
 */
export default function HomePage(): ReactElement {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-14 sm:pt-20">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-orange-deep">
          Korai mats
        </p>
        <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight text-navy sm:text-5xl">
          Mats sized for your room, delivered anywhere in India.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-muted">
          Choose a standard size or tell us your own dimensions. You will see the
          full price, including delivery, before you pay — by UPI or cash on
          delivery.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {/* Orange always carries deep-navy text: white on orange fails contrast. */}
          <a
            href="#how-it-works"
            className="inline-flex items-center rounded-md bg-orange px-5 py-3 font-semibold text-navy transition hover:bg-orange-deep"
          >
            How ordering works
          </a>
          <a
            href="#sizing"
            className="inline-flex items-center rounded-md border border-navy/20 bg-white px-5 py-3 font-semibold text-navy transition hover:border-navy/40"
          >
            About sizes
          </a>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-semibold text-navy">How ordering works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: 'Pick a size and colour',
              body: 'Standard sizes are listed on each mat. Colours and designs depend on what is in stock that week.',
            },
            {
              title: 'See the real total',
              body: 'Delivery is added by your pincode and shown before payment. No surprise fee at the end.',
            },
            {
              title: 'Pay by UPI or COD',
              body: 'UPI is confirmed manually against your 12-digit reference. Cash on delivery is available where the courier allows it.',
            },
          ].map((step, index) => (
            <li key={step.title} className="rounded-card border border-sand bg-white p-5">
              <span className="text-sm font-semibold text-orange-deep">Step {index + 1}</span>
              <h3 className="mt-2 font-semibold text-navy">{step.title}</h3>
              <p className="mt-2 text-sm text-ink-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="sizing" className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-semibold text-navy">About sizes</h2>
        <p className="mt-4 max-w-2xl text-ink-muted">
          A mat is described by its width and length in centimetres, with the
          familiar feet size alongside. If a standard size does not fit, enter
          your own measurements and the price is calculated from the same rate
          the shop uses for every size.
        </p>
        <p className="mt-4 max-w-2xl text-sm text-ink-muted">
          {BRAND.name} sells in India. Prices are in rupees; delivery charges
          depend on the delivery zone.
        </p>
      </section>
    </>
  )
}
