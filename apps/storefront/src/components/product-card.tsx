import Link from 'next/link'
import type { ReactElement } from 'react'
import type { ProductView } from '@/lib/catalogue'
import { ArrowRight } from './icons'
import { ProductImage } from './product-image'
import { Price } from './price'
import { Card, CardBody } from './ui/card'

/**
 * One mat in the catalogue. Everything shown comes from the server-rendered
 * product view; there is no stock counter, no fake discount and no review score.
 */
export function ProductCard({ product }: { product: ProductView }): ReactElement {
  const shownSizes = product.sizes.slice(0, 3)
  const extraSizes = product.sizes.length - shownSizes.length

  return (
    <Card className="group lift flex flex-col overflow-hidden hover:border-navy/25">
      <Link href={`/shop/${product.handle}`} className="relative block">
        <ProductImage
          src={product.imageUrl}
          alt={`${product.title}${product.design ? ` — ${product.design}` : ''} korai mat`}
          className="rounded-none border-0 border-b border-sand"
        />
        {product.design && (
          <span className="absolute left-3 top-3 rounded-full border border-sand bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink-muted shadow-sm">
            {product.design}
          </span>
        )}
      </Link>

      <CardBody className="flex flex-1 flex-col">
        <h3 className="text-lg font-semibold leading-snug text-navy">
          <Link
            href={`/shop/${product.handle}`}
            className="rounded-sm underline-offset-4 hover:underline hover:decoration-orange hover:decoration-2"
          >
            {product.title}
          </Link>
        </h3>

        {product.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {product.description}
          </p>
        )}

        {shownSizes.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Available sizes">
            {shownSizes.map((size) => (
              <li
                key={size}
                className="rounded-full border border-sand bg-cream px-2.5 py-0.5 text-xs font-medium text-ink-muted"
              >
                {size}
              </li>
            ))}
            {extraSizes > 0 && (
              <li className="rounded-full border border-sand px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                +{extraSizes} more
              </li>
            )}
          </ul>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              From
            </span>
            <Price paise={product.minPricePaise} className="text-lg font-semibold" />
          </p>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-navy">
            Details
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </span>
        </div>
      </CardBody>
    </Card>
  )
}
