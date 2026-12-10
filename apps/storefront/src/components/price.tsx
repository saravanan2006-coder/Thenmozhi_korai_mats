import type { ReactElement } from 'react'
import { formatINR } from '@tkm/shared'
import { cn } from '@/lib/cn'

/**
 * Prices are formatted from integer paise, never from a float or a string that
 * came from the browser. `null` means the admin has not priced the variant yet:
 * say so plainly instead of showing ₹0.
 */
export function Price({
  paise,
  className,
}: {
  paise: number | null
  className?: string
}): ReactElement {
  if (paise === null) {
    return <span className={cn('text-sm font-medium text-ink-muted', className)}>Price not set</span>
  }

  return (
    <span className={cn('font-display font-semibold tabular-nums text-navy', className)}>
      {formatINR(paise)}
    </span>
  )
}

/** "From ₹1,099" when variants differ in price; a single price otherwise. */
export function PriceRange({
  minPaise,
  maxPaise,
  className,
}: {
  minPaise: number | null
  maxPaise: number | null
  className?: string
}): ReactElement {
  if (minPaise === null) {
    return <Price paise={null} className={className} />
  }

  if (maxPaise === null || minPaise === maxPaise) {
    return <Price paise={minPaise} className={className} />
  }

  return (
    <span className={cn('font-display font-semibold tabular-nums text-navy', className)}>
      {formatINR(minPaise)} – {formatINR(maxPaise)}
    </span>
  )
}
