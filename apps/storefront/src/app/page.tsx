import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { BRAND, formatINR } from '@tkm/shared'
import {
  ArrowRight,
  Check,
  Expand,
  Leaf,
  MapPin,
  Ruler,
  ShieldCheck,
  Truck,
} from '@/components/icons'
import { MatArt } from '@/components/mat-art'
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

const VALUE = [
  {
    icon: Ruler,
    title: 'Standard sizes',
    body: 'Listed in feet and centimetres, so you can match the size you already know.',
  },
  {
    icon: Expand,
    title: 'Custom to 6 × 4 ft',
    body: 'Send your measurements and see the price before you order.',
  },
  {
    icon: Truck,
    title: 'All-India delivery',
    body: 'The charge comes from your pincode and is shown before you pay.',
  },
  {
    icon: ShieldCheck,
    title: 'Checked by hand',
    body: 'Every UPI reference is confirmed against the bank statement before dispatch.',
  },
] as const

const STEPS = [
  {
    title: 'Pick a size and colour',
    body: 'Each mat lists the sizes and colours available. If none of them fits, enter your own measurements.',
  },
  {
    title: 'See the full total',
    body: 'Enter your pincode. Delivery is added and the final amount is shown before you pay.',
  },
  {
    title: 'Pay by UPI',
    body: "Pay to the shop's UPI ID from any UPI app, then enter the 12-digit reference. We confirm it by hand.",
  },
] as const

const DELIVERY = [
  {
    icon: Truck,
    title: 'All-India delivery',
    body: 'Delivery is available across India. The charge depends on your delivery zone and is shown at checkout.',
  },
  {
    icon: ShieldCheck,
    title: 'Pay by UPI',
    body: 'Pay from any UPI app. Each reference is checked against the bank statement before the mat is dispatched.',
  },
  {
    icon: MapPin,
    title: 'Track your order',
    body: 'Keep the private link from your order page. It shows the payment and dispatch status.',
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
      {/* Hero ----------------------------------------------------------------- */}
      <section className="weave-field relative overflow-hidden border-b border-sand">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-orange/10 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:pb-24 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-sand bg-white/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-orange-ink">
              <Leaf className="h-3.5 w-3.5" />
              Korai mats · Tamil Nadu
            </span>

            <h1 className="mt-6 max-w-2xl font-display text-4xl font-bold leading-[1.04] tracking-tight text-navy sm:text-6xl">
              A mat that fits
              <br className="hidden sm:block" /> your room.
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">
              Choose a standard size, or send us your own measurements. You see the full price,
              delivery included, before you pay.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/shop" size="lg">
                Shop mats
                <ArrowRight className="h-5 w-5" />
              </ButtonLink>
              <ButtonLink href="/custom-size" variant="secondary" size="lg">
                Custom size
              </ButtonLink>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-sand pt-6">
              <div>
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Delivery
                </dt>
                <dd className="mt-1 text-sm font-semibold text-navy">All India</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Payment
                </dt>
                <dd className="mt-1 text-sm font-semibold text-navy">UPI</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  Sizes
                </dt>
                <dd className="mt-1 text-sm font-semibold text-navy">Standard &amp; custom</dd>
              </div>
            </dl>
          </div>

          <div className="relative mx-auto mb-6 w-full max-w-md lg:mb-0 lg:max-w-none">
            <MatArt />
            <div className="absolute -bottom-6 left-2 w-60 rounded-card border border-sand bg-white/95 p-4 shadow-card backdrop-blur sm:left-6">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-ink-muted">
                Standard mats
              </p>
              {fromPaise !== null ? (
                <p className="mt-1 font-display text-2xl font-bold tabular-nums text-navy">
                  From {formatINR(fromPaise)}
                </p>
              ) : (
                <p className="mt-1 font-display text-xl font-bold text-navy">
                  Browse the catalogue
                </p>
              )}
              <p className="mt-1 text-xs text-ink-muted">Delivery added from your pincode.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Value strip ---------------------------------------------------------- */}
      <section aria-label="Why shop here" className="border-b border-sand bg-white">
        <ul className="mx-auto grid max-w-6xl gap-x-8 gap-y-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {VALUE.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cream text-orange-ink ring-1 ring-sand">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-navy">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured mats -------------------------------------------------------- */}
      <section aria-labelledby="featured-heading" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
              The collection
            </p>
            <h2 id="featured-heading" className="mt-3 text-3xl font-bold text-navy sm:text-4xl">
              Mats to start with
            </h2>
            <p className="mt-3 text-ink-muted">
              {SITE_COPY.measurementsNote} Colours and designs are the ones currently listed for
              each mat.
            </p>
          </div>
          <ButtonLink href="/shop" variant="secondary">
            View all mats
            <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>

        {catalogueUnavailable ? (
          <Card className="mt-8">
            <CardBody>
              <p className="font-semibold text-navy">The catalogue is not loading right now.</p>
              <p className="mt-2 text-sm text-ink-muted">
                Please try again in a minute. Nothing has been lost, and no order can be placed
                while the catalogue is unavailable.
              </p>
            </CardBody>
          </Card>
        ) : featured.length > 0 ? (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 text-ink-muted">
            No mats are published yet. The owner can add them from the admin dashboard.
          </p>
        )}
      </section>

      {/* Two ways to size ----------------------------------------------------- */}
      <section aria-labelledby="fit-heading" className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
            Right size, first time
          </p>
          <h2 id="fit-heading" className="mt-3 text-3xl font-bold text-navy sm:text-4xl">
            Two ways to get the fit you want
          </h2>
          <p className="mt-3 text-ink-muted">
            Start from a standard size, or tell us exactly what your room needs.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Card className="lift flex flex-col overflow-hidden">
            <div className="weave-mat flex items-center gap-3 border-b border-sand px-6 py-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white/80 text-navy ring-1 ring-navy/10">
                <Ruler className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                Standard sizes
              </span>
            </div>
            <CardBody className="flex flex-1 flex-col">
              <h3 className="text-xl font-semibold text-navy">Match a size you already know</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Every mat lists its sizes in feet and centimetres. Compare them with your doorway,
                veranda or room before you choose.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-navy">
                {['Feet and centimetres on every mat', 'Filter the catalogue by size', 'No guesswork at checkout'].map(
                  (item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-orange-ink" />
                      {item}
                    </li>
                  ),
                )}
              </ul>
              <div className="mt-auto pt-6">
                <ButtonLink href="/size-guide" variant="secondary">
                  See the size guide
                </ButtonLink>
              </div>
            </CardBody>
          </Card>

          <Card className="lift flex flex-col overflow-hidden">
            <div className="weave-deep flex items-center gap-3 border-b border-navy px-6 py-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-cream/10 text-cream ring-1 ring-cream/20">
                <Expand className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-cream/70">
                Custom size
              </span>
            </div>
            <CardBody className="flex flex-1 flex-col">
              <h3 className="text-xl font-semibold text-navy">Give us your measurements</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Enter width and length in centimetres or feet. The price is calculated per square
                foot from the rate set for that mat, and shown before you add it to the cart.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-navy">
                {['Up to 6 ft × 4 ft', 'Per-square-foot price, shown up front', 'One mat, one exact size'].map(
                  (item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-orange-ink" />
                      {item}
                    </li>
                  ),
                )}
              </ul>
              <div className="mt-auto pt-6">
                <ButtonLink href="/custom-size">Price a custom size</ButtonLink>
              </div>
            </CardBody>
          </Card>
        </div>
      </section>

      {/* How ordering works --------------------------------------------------- */}
      <section id="how-it-works" className="mt-12 border-y border-sand bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
              Simple from start to finish
            </p>
            <h2 className="mt-3 text-3xl font-bold text-navy sm:text-4xl">How ordering works</h2>
          </div>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-navy font-display text-lg font-bold text-cream">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-navy">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Custom size band ----------------------------------------------------- */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="weave-deep relative overflow-hidden rounded-[1.5rem] px-6 py-12 sm:px-12 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-cream/10"
          />
          <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">
                Custom size
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold text-cream sm:text-4xl">
                A size that is not on the list?
              </h2>
              <p className="mt-4 max-w-xl text-cream/80">{SITE_COPY.customSizeNote}</p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <ButtonLink href="/custom-size" size="lg">
                Calculate a custom size
                <ArrowRight className="h-5 w-5" />
              </ButtonLink>
              <Link
                href="/size-guide"
                className="inline-flex min-h-12 items-center rounded-md px-2 font-semibold text-cream underline decoration-orange decoration-2 underline-offset-4 hover:decoration-cream"
              >
                See standard sizes
              </Link>
            </div>
          </div>
          <p className="relative mt-8 border-t border-cream/15 pt-4 text-xs text-cream/60">
            Custom sizes go up to 6 ft × 4 ft. The price is calculated per square foot and shown
            before you order.
          </p>
        </div>
      </section>

      {/* Delivery and payment ------------------------------------------------- */}
      <section aria-labelledby="delivery-heading" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
            No surprises
          </p>
          <h2 id="delivery-heading" className="mt-3 text-3xl font-bold text-navy sm:text-4xl">
            Delivery and payment
          </h2>
          <p className="mt-3 text-ink-muted">
            Everything is decided before you pay, so the amount you see is the amount you pay.
          </p>
        </div>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {DELIVERY.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Card className="lift h-full">
                <CardBody>
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-cream text-orange-ink ring-1 ring-sand">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-semibold text-navy">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* Closing note --------------------------------------------------------- */}
      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
        <p className="border-t border-sand pt-6 text-sm text-ink-muted">
          {BRAND.name} sells korai mats across India. Product photos are being prepared; every image
          slot on this site says so until a real photo is uploaded.
        </p>
      </section>
    </>
  )
}
