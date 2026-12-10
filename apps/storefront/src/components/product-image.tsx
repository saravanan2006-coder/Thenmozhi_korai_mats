import Image from 'next/image'
import type { ReactElement } from 'react'
import { cn } from '@/lib/cn'
import { SITE_COPY } from '@/content/site'

const PLACEHOLDER_PATH = '/images/placeholder-mat.svg'

export function isPlaceholderImage(src: string | null | undefined): boolean {
  return !src || src === PLACEHOLDER_PATH
}

/**
 * Product photography slot.
 *
 * Until the owner uploads real photos, we render a clearly labelled placeholder
 * instead of a stock image of a different product. Misleading imagery is a
 * trust problem, and the copy rules forbid implying things the product is not.
 *
 * Real images use next/image (AVIF/WebP, bounded sizes). The placeholder is a
 * styled panel, not an <img>, so screen readers hear "Photo coming soon" rather
 * than a broken alternative.
 */
export function ProductImage({
  src,
  alt,
  className,
  priority = false,
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
}: {
  src: string | null | undefined
  alt: string
  className?: string
  priority?: boolean
  sizes?: string
}): ReactElement {
  if (!src || src === PLACEHOLDER_PATH) {
    return (
      <div
        role="img"
        aria-label={`${alt}. ${SITE_COPY.photoComingSoon}.`}
        className={cn(
          'placeholder-weave relative flex aspect-[4/3] w-full items-end overflow-hidden rounded-md border border-sand',
          className,
        )}
      >
        <span className="m-3 rounded-full border border-sand bg-white/90 px-3 py-1 text-xs font-semibold text-ink-muted">
          {SITE_COPY.photoComingSoon}
        </span>
      </div>
    )
  }

  return (
    <div className={cn('relative aspect-[4/3] w-full overflow-hidden rounded-md border border-sand bg-white', className)}>
      <Image
        src={src}
        alt={alt}
        width={1200}
        height={900}
        sizes={sizes}
        priority={priority}
        className="h-full w-full object-cover"
      />
    </div>
  )
}
