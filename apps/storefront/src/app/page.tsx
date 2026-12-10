import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { BRAND, formatINR } from '@tkm/shared'
import { ProductCard } from '@/components/product-card'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { SITE_COPY } from '@/content/site'
import { toProductView, type ProductView } from '@/lib/catalogue'
import { listProducts } from '@/lib/medusa'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

// Catalogue pages must never be baked with a build-time snapshot: prices and
// availability change in the admin, and a CI build has no database. Rendering
// on demand keeps the page truthful; the Medusa fetch itself is cached for 60s.
export const dynamic = 'force-dynamic'

const STEPS = [
  {
    title: 'Pick a size and colour',
    body: 'Each mat lists the sizes and colours available. If none of them fits, enter your own measurements.',
  },
  {
    title: 'See the real total',
    body: 'Delivery is calculated from your pincode and shown before you pay. The amount you see is the amount you pay.',
  },
  {
    title: 'Pay by UPI or COD',
    body: 'Pay by UPI and keep the 12-digit reference. Cash on delivery is available where the courier offers it.',
  },
] as const

export default async function HomePage(): Promise<ReactElement> {
  let products: ProductView[] = []
  let catalogueUnavailable = false

  try {
    const data = await listProducts({ limit: 24 })
    products = data.products.map(toProductView)
  } catch (error) {
    // Never fail the whole home page because the catalogue API is down. The
    // navigation still works and the message is honest about the state.
    console.error('Home page could not load the catalogue', error)
    catalogueUnavailable = true
  }

  const priced = products
    .map((product) => product.minPricePaise)
    .filter((price): price is number => price !== null)
  const fromPaise = priced.length > 0 ? Math.min(...priced) : null
  const featured = products.slice(0, 3)

  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.35fr_1fr] lg:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
            Korai mats
          </p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight text-navy sm:text-5xl">
            Mats sized for your room, delivered anywhere in India.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-muted">
            Choose a standard size or give us your own measurements. You will see the full
            price, including delivery, before you pay.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {/* Orange always carries deep-navy text: white on orange fails contrast. */}
            <ButtonLink href="/shop" size="lg">
              Shop mats
            </ButtonLink>
            <ButtonLink href="/custom-size" variant="secondary" size="lg">
              Custom size
            </ButtonLink>
          </div>

          <p className="mt-5 text-sm text-ink-muted">
            {SITE_COPY.paymentNote} {SITE_COPY.pricesNote}
          </p>
        </div>

        <Card className="lg:justify-self-end lg:w-full lg:max-w-sm">
          <CardBody>
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
              Standard mats
            </p>
            {fromPaise !== null ? (
              <p className="mt-2 font-display text-4xl font-bold tabular-nums text-navy">
                From {formatINR(fromPaise)}
              </p>
            ) : (
              <p className="mt-2 text-lg font-semibold text-navy">Browse the catalogue</p>
            )}
            <p className="mt-3 text-sm text-ink-muted">{SITE_COPY.deliveryNote}</p>
            <ul className="mt-5 space-y-2 border-t border-sand pt-4 text-sm text-navy">
              <li>Standard sizes in feet and centimetres</li>
              <li>Custom measurements priced per square foot</li>
              <li>UPI or cash on delivery</li>
            </ul>
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="featured-heading" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="featured-heading" className="text-2xl font-semibold text-navy sm:text-3xl">
              A few mats to start with
            </h2>
            <p className="mt-2 max-w-2xl text-ink-muted">
              {SITE_COPY.measurementsNote} Colours and designs are the ones currently listed for each
              mat.
            </p>
          </div>
          <ButtonLink href="/shop" variant="secondary">
            View all mats
          </ButtonLink>
        </div>

        {catalogueUnavailable ? (
          <Card className="mt-6">
            <CardBody>
              <p className="font-semibold text-navy">The catalogue is not loading right now.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Please try again in a minute. Nothing has been lost, and no order can be placed
                while the catalogue is unavailable.
              </p>
            </CardBody>
          </Card>
        ) : featured.length > 0 ? (
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-ink-muted">
            No mats are published yet. The owner can add them from the admin dashboard.
          </p>
        )}
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h2 className="text-2xl font-semibold text-navy sm:text-3xl">How ordering works</h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full">
                <CardBody>
                  <span className="font-display text-sm font-semibold text-orange-ink">
                    Step {index + 1}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold text-navy">{step.title}</h3>
                  <p className="mt-2 text-sm text-ink-muted">{step.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-card bg-navy px-6 py-10 sm:px-10">
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="text-2xl font-semibold text-cream sm:text-3xl">
                A size that is not on the list?
              </h2>
              <p className="mt-3 max-w-xl text-cream/85">
                {SITE_COPY.customSizeNote}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <ButtonLink href="/custom-size" size="lg">
                Calculate a custom size
              </ButtonLink>
              <Link
                href="/size-guide"
                className="inline-flex min-h-12 items-center rounded-md px-2 font-semibold text-cream underline decoration-orange decoration-2 underline-offset-4 hover:decoration-cream"
              >
                See standard sizes
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h2 className="text-2xl font-semibold text-navy sm:text-3xl">Delivery and payment</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          <Card>
            <CardBody>
              <h3 className="font-semibold text-navy">All-India delivery</h3>
              <p className="mt-2 text-sm text-ink-muted">
                Delivery is available across India. The charge depends on your delivery zone and is
                shown before payment.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h3 className="font-semibold text-navy">UPI</h3>
              <p className="mt-2 text-sm text-ink-muted">
                Pay to the shop&apos;s UPI ID and keep the 12-digit reference. Each payment is checked
                by hand before the order is confirmed.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h3 className="font-semibold text-navy">Cash on delivery</h3>
              <p className="mt-2 text-sm text-ink-muted">
                Available where the courier allows it and within the order value the shop has set.
              </p>
            </CardBody>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <p className="border-t border-sand pt-6 text-sm text-ink-muted">
          {BRAND.name} sells korai mats in India. Product photos are being prepared; every image slot
          on this site says so until a real photo is uploaded.
        </p>
      </section>
    </>
  )
}
