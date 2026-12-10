import Link from 'next/link'
import type { ReactElement } from 'react'
import type { ProductView } from '@/lib/catalogue'
import { ProductImage } from './product-image'
import { Price } from './price'
import { Badge } from './ui/badge'
import { Card, CardBody } from './ui/card'

/**
 * One mat in the catalogue. Everything shown comes from the server-rendered
 * product view; there is no stock counter, no fake discount and no review score.
 */
export function ProductCard({ product }: { product: ProductView }): ReactElement {
  return (
    <Card className="flex flex-col overflow-hidden">
      <Link
        href={`/shop/${product.handle}`}
        className="block rounded-t-card"
      >
        <ProductImage
          src={product.imageUrl}
          alt={`${product.title}${product.design ? ` — ${product.design}` : ''} korai mat`}
          className="rounded-none border-0 border-b border-sand"
        />
      </Link>

      <CardBody className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-lg font-semibold text-navy">
            <Link
              href={`/shop/${product.handle}`}
              className="rounded-sm underline-offset-4 hover:underline hover:decoration-orange hover:decoration-2"
            >
              {product.title}
            </Link>
          </h3>
          {product.design && <Badge tone="outline">{product.design}</Badge>}
        </div>

        {product.description && (
          <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{product.description}</p>
        )}

        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-2 pt-4">
          <p className="flex items-baseline gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">From</span>
            <Price paise={product.minPricePaise} className="text-lg" />
          </p>
          <span className="text-sm font-semibold text-navy">
            {product.sizes.length} {product.sizes.length === 1 ? 'size' : 'sizes'}
          </span>
        </div>
      </CardBody>
    </Card>
  )
}
