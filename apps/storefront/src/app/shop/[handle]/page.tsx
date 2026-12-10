import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactElement } from 'react'
import { BRAND, formatINR } from '@tkm/shared'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { JsonLd } from '@/components/json-ld'
import { Price, PriceRange } from '@/components/price'
import { ProductImage, isPlaceholderImage } from '@/components/product-image'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { SITE_COPY } from '@/content/site'
import { toProductView, type ProductView } from '@/lib/catalogue'
import { publicEnv } from '@/lib/env'
import { getProductByHandle } from '@/lib/medusa'

interface PageProps {
  params: Promise<{ handle: string }>
}

async function loadProduct(handle: string): Promise<{
  product: ProductView | null
  unavailable: boolean
}> {
  try {
    const raw = await getProductByHandle(handle)
    return { product: raw ? toProductView(raw) : null, unavailable: false }
  } catch (error) {
    console.error(`Product page could not load ${handle}`, error)
    return { product: null, unavailable: true }
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params
  const { product } = await loadProduct(handle)

  if (!product) {
    return { title: 'Mat not found' }
  }

  const description = product.description.slice(0, 155) || BRAND.tagline

  return {
    title: product.title,
    description,
    alternates: { canonical: `/shop/${product.handle}` },
    openGraph: {
      type: 'website',
      title: `${product.title} | ${BRAND.name}`,
      description,
    },
  }
}

export default async function ProductPage({ params }: PageProps): Promise<ReactElement> {
  const { handle } = await params
  const { product, unavailable } = await loadProduct(handle)

  if (unavailable) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Mats', href: '/shop' }]} />
        <Card className="mt-6 max-w-2xl">
          <CardBody>
            <h1 className="text-2xl font-semibold text-navy">This mat cannot be loaded right now.</h1>
            <p className="mt-2 text-ink-muted">
              The catalogue service is not responding. Please try again in a minute.
            </p>
            <div className="mt-5">
              <ButtonLink href="/shop" variant="secondary">
                Back to all mats
              </ButtonLink>
            </div>
          </CardBody>
        </Card>
      </div>
    )
  }

  if (!product) notFound()

  const pricedVariants = product.variants.filter((variant) => variant.pricePaise !== null)
  const careNotes = SITE_COPY.careNote

  const structuredData: Record<string, unknown> | null =
    product.minPricePaise === null
      ? null
      : {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.title,
          description: product.description || BRAND.tagline,
          ...(product.imageUrl && !isPlaceholderImage(product.imageUrl)
            ? { image: new URL(product.imageUrl, publicEnv.siteUrl).toString() }
            : {}),
          brand: { '@type': 'Brand', name: BRAND.name },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: (product.minPricePaise / 100).toFixed(2),
            url: new URL(`/shop/${product.handle}`, publicEnv.siteUrl).toString(),
          },
        }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Mats', href: '/shop' },
          { label: product.title },
        ]}
      />

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <div>
          <ProductImage
            src={product.imageUrl}
            alt={`${product.title}${product.design ? ` — ${product.design}` : ''} korai mat`}
            priority
            sizes="(min-width: 1024px) 55vw, 100vw"
          />
          <p className="mt-3 text-sm text-ink-muted">
            {isPlaceholderImage(product.imageUrl)
              ? 'A real photo of this mat will replace this labelled slot. The label is shown on every page until then.'
              : SITE_COPY.measurementsNote}
          </p>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {product.categoryNames[0] && <Badge tone="neutral">{product.categoryNames[0]}</Badge>}
            {product.design && <Badge tone="outline">{product.design}</Badge>}
          </div>

          <h1 className="mt-3 text-3xl font-bold text-navy sm:text-4xl">{product.title}</h1>

          <p className="mt-4 flex items-baseline gap-2">
            <span className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
              {product.minPricePaise !== product.maxPricePaise ? 'From' : 'Price'}
            </span>
            <PriceRange
              minPaise={product.minPricePaise}
              maxPaise={product.maxPricePaise}
              className="text-3xl"
            />
          </p>

          <p className="mt-2 text-sm text-ink-muted">
            {SITE_COPY.deliveryNote} {SITE_COPY.pricesNote}
          </p>

          <section aria-labelledby="prices-heading" className="mt-8">
            <h2 id="prices-heading" className="text-lg font-semibold text-navy">
              Sizes and colours
            </h2>

            {pricedVariants.length > 0 ? (
              <div className="mt-3 overflow-x-auto rounded-card border border-sand bg-white">
                <table className="w-full min-w-[28rem] border-collapse text-sm">
                  <caption className="sr-only">
                    {product.title}: price for each size and colour
                  </caption>
                  <thead>
                    <tr className="border-b border-sand bg-cream/60 text-left text-xs uppercase tracking-wide text-ink-muted">
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Size
                      </th>
                      {product.colours.length > 0 && (
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Colour
                        </th>
                      )}
                      <th scope="col" className="px-4 py-3 text-right font-semibold">
                        Price
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pricedVariants.map((variant) => (
                      <tr key={variant.id} className="border-b border-sand/70 last:border-0">
                        <th scope="row" className="px-4 py-3 text-left font-semibold text-navy">
                          {variant.size}
                        </th>
                        {product.colours.length > 0 && (
                          <td className="px-4 py-3 text-ink-muted">{variant.colour || '—'}</td>
                        )}
                        <td className="px-4 py-3 text-right">
                          <Price paise={variant.pricePaise} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 rounded-card border border-sand bg-white p-4 text-sm text-ink-muted">
                This mat has no prices set yet. The shop owner can add them from the admin dashboard.
              </p>
            )}
          </section>

          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/custom-size">Price a custom size</ButtonLink>
            <ButtonLink href="/shop" variant="secondary">
              Back to all mats
            </ButtonLink>
          </div>

          <div className="mt-8 rounded-card border border-sand bg-white p-5">
            <h2 className="text-lg font-semibold text-navy">About this mat</h2>
            {product.description && <p className="mt-2 text-sm text-ink-muted">{product.description}</p>}
            <dl className="mt-4 space-y-3 border-t border-sand pt-4 text-sm">
              <div>
                <dt className="font-semibold text-navy">Care</dt>
                <dd className="text-ink-muted">{careNotes}</dd>
              </div>
              <div>
                <dt className="font-semibold text-navy">Delivery</dt>
                <dd className="text-ink-muted">{SITE_COPY.deliveryNote}</dd>
              </div>
              <div>
                <dt className="font-semibold text-navy">Payment</dt>
                <dd className="text-ink-muted">{SITE_COPY.paymentNote}</dd>
              </div>
            </dl>
          </div>

          <p className="mt-6 text-sm text-ink-muted">
            Need help choosing?{' '}
            <Link
              href="/size-guide"
              className="font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4"
            >
              Compare standard sizes
            </Link>
            .
          </p>
        </div>
      </div>

      {structuredData && <JsonLd data={structuredData} />}

      {product.minPricePaise !== null && (
        <p className="mt-10 border-t border-sand pt-6 text-sm text-ink-muted">
          {formatINR(product.minPricePaise)} is the lowest listed price for this mat. The table above
          lists every size and colour currently offered.
        </p>
      )}
    </div>
  )
}
