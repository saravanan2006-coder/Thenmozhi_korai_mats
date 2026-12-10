import type { ComponentProps, ReactElement } from 'react'
import { cn } from '@/lib/cn'

/**
 * Small label. Orange is not a text colour on light surfaces, so the orange
 * variant uses `orange-ink`; the solid variant keeps navy text on orange.
 */
export function Badge({
  tone = 'neutral',
  className,
  ...props
}: ComponentProps<'span'> & {
  tone?: 'neutral' | 'outline' | 'solid'
}): ReactElement {
  const tones = {
    neutral: 'bg-sand/60 text-navy',
    outline: 'border border-sand bg-white text-ink-muted',
    solid: 'bg-orange text-navy',
  } as const

  return (
    <span
      {...props}
      className={cn(
        'inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold',
        tones[tone],
        className,
      )}
    />
  )
}
