import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { ProductCard } from '@/components/product-card'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { inputClasses, labelClasses } from '@/components/ui/field'
import { SITE_COPY } from '@/content/site'
import {
  MAX_PRODUCTS,
  PAGE_SIZE,
  catalogueHref,
  filterProducts,
  parseCatalogueFilters,
  toProductView,
  type ProductView,
} from '@/lib/catalogue'
import { listProducts } from '@/lib/medusa'

export const metadata: Metadata = {
  title: 'Mats',
  description:
    'Browse korai mats by size and colour. Standard sizes or your own measurements, delivered across India.',
  alternates: { canonical: '/shop' },
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, 'en-IN'))
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<ReactElement> {
  const filters = parseCatalogueFilters(await searchParams)

  let products: ProductView[] = []
  let catalogueUnavailable = false
  let capped = false

  try {
    // One capped read, then filter and paginate on the server. With a catalogue
    // this size that is cheaper and simpler than a custom query endpoint; the
    // cap guarantees a pathological query cannot fetch the whole table.
    const data = await listProducts({ q: filters.q, limit: MAX_PRODUCTS })
    products = data.products.map(toProductView)
    capped = data.count > MAX_PRODUCTS
  } catch (error) {
    console.error('Shop page could not load the catalogue', error)
    catalogueUnavailable = true
  }

  products.sort((a, b) => a.title.localeCompare(b.title, 'en-IN'))

  // Filter options come from the whole result set so a chosen filter does not
  // remove the other choices from the form.
  const allSizes = uniqueSorted(products.flatMap((product) => product.sizes))
  const allColours = uniqueSorted(products.flatMap((product) => product.colours))

  const filtered = filterProducts(products, filters)
  const totalPages = Math.max(1, Math.min(Math.ceil(filtered.length / PAGE_SIZE), 50))
  const page = Math.min(filters.page, totalPages)
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const hasFilters = Boolean(filters.q || filters.size || filters.colour)

  return (
    <>
      <section className="weave-field border-b border-sand">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <header className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
              Catalogue
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold text-navy sm:text-5xl">
              Korai mats
            </h1>
            <p className="mt-4 text-lg text-ink-muted">
              Filter by size or colour. Prices are shown per mat, and delivery is added from your
              pincode before payment.
            </p>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <form
        action="/shop"
        method="get"
        aria-label="Filter mats"
        className="mt-8 rounded-card border border-sand bg-white p-4 shadow-card sm:p-5"
      >
        <div className="grid gap-4 md:grid-cols-[1.6fr_1fr_1fr_auto] md:items-end">
          <div>
            <label htmlFor="q" className={labelClasses}>
              Search
            </label>
            <input
              id="q"
              name="q"
              type="search"
              maxLength={80}
              defaultValue={filters.q ?? ''}
              placeholder="Mat name or design"
              className={inputClasses}
            />
          </div>

          <div>
            <label htmlFor="size" className={labelClasses}>
              Size
            </label>
            <select id="size" name="size" defaultValue={filters.size ?? ''} className={inputClasses}>
              <option value="">Any size</option>
              {allSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="colour" className={labelClasses}>
              Colour
            </label>
            <select
              id="colour"
              name="colour"
              defaultValue={filters.colour ?? ''}
              className={inputClasses}
            >
              <option value="">Any colour</option>
              {allColours.map((colour) => (
                <option key={colour} value={colour}>
                  {colour}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <ButtonLink href="/shop" variant="secondary" size="md">
              Reset
            </ButtonLink>
            <Button type="submit">Apply</Button>
          </div>
        </div>
      </form>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-navy" aria-live="polite">
          {catalogueUnavailable
            ? 'Catalogue unavailable'
            : `${filtered.length} ${filtered.length === 1 ? 'mat' : 'mats'}${
                hasFilters ? ' match these filters' : ''
              }`}
        </p>
        {hasFilters && (
          <Link
            href="/shop"
            className="text-sm font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4"
          >
            {SITE_COPY.clearFilters}
          </Link>
        )}
      </div>

      {catalogueUnavailable ? (
        <Card className="mt-4">
          <CardBody>
            <h2 className="font-semibold text-navy">The catalogue is not loading right now.</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Please try again in a minute. You can still read the{' '}
              <Link href="/size-guide" className="underline underline-offset-4">
                size guide
              </Link>
              .
            </p>
          </CardBody>
        </Card>
      ) : visible.length === 0 ? (
        <Card className="mt-4">
          <CardBody>
            <h2 className="text-lg font-semibold text-navy">
              {hasFilters ? SITE_COPY.noResults : 'No mats are published yet.'}
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              {hasFilters
                ? 'Try a different size or colour. If you need a size that is not listed, you can order a custom size.'
                : 'The owner can add products from the admin dashboard.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {hasFilters && (
                <ButtonLink href="/shop" variant="secondary" size="sm">
                  {SITE_COPY.clearFilters}
                </ButtonLink>
              )}
              <ButtonLink href="/custom-size" size="sm">
                Custom size
              </ButtonLink>
            </div>
          </CardBody>
        </Card>
      ) : (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav aria-label="Catalogue pages" className="mt-10 flex items-center justify-between gap-4">
          {page > 1 ? (
            <ButtonLink
              href={catalogueHref({ ...filters, page: page - 1 })}
              variant="secondary"
              size="sm"
            >
              Previous
            </ButtonLink>
          ) : (
            <span />
          )}
          <p className="text-sm text-ink-muted">
            Page {page} of {totalPages}
          </p>
          {page < totalPages ? (
            <ButtonLink href={catalogueHref({ ...filters, page: page + 1 })} variant="secondary" size="sm">
              Next
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      )}

      {capped && (
        <p className="mt-6 text-sm text-ink-muted">
          Showing the first {MAX_PRODUCTS} mats. Use search or a filter to narrow the list.
        </p>
      )}

      <p className="mt-8 text-sm text-ink-muted">
        Looking for a size that is not listed?{' '}
        <Link
          href="/custom-size"
          className="font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4"
        >
          Price a custom size
        </Link>
        .
      </p>
      </div>
    </>
  )
}
