import type { ReactElement } from 'react'
import { cn } from '@/lib/cn'

/**
 * A decorative illustration of a korai mat, drawn entirely in CSS.
 *
 * This is deliberately *not* a product photo: it is an abstract texture that
 * gives the page warmth while real photographs are still being prepared. It is
 * `aria-hidden` because it carries no information a screen reader needs, and it
 * uses only existing palette colours so it can never drift from the theme.
 */
export function MatArt({ className }: { className?: string }): ReactElement {
  return (
    <div aria-hidden="true" className={cn('relative mx-auto w-full max-w-md', className)}>
      {/* Soft card the mat rests on */}
      <div className="relative rounded-[1.5rem] border border-sand bg-white p-3 shadow-lift">
        <div className="weave-mat relative aspect-[4/5] w-full overflow-hidden rounded-[1.05rem] ring-1 ring-navy/10">
          {/* Border bands */}
          <div className="absolute inset-5 rounded-[0.7rem] border-2 border-orange/70" />
          <div className="absolute inset-[1.85rem] rounded-[0.5rem] border border-navy/20" />

          {/* Centre motif */}
          <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-sm border border-navy/15" />
          <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-sm bg-orange/15" />

          {/* Fringe along the lower edge */}
          <div className="mat-fringe absolute inset-x-6 bottom-0 h-7" />
        </div>
      </div>

      {/* Small woven swatch peeking out, for depth */}
      <div className="absolute -right-4 -top-4 hidden h-20 w-14 rotate-6 rounded-md border border-sand bg-white p-1 shadow-card sm:block">
        <div className="weave-mat h-full w-full rounded-[0.3rem] ring-1 ring-navy/10" />
      </div>
    </div>
  )
}
