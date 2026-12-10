import Link from 'next/link'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '@/lib/cn'

/**
 * Button styling, in one place.
 *
 * `primary` is the only orange surface, and its text is always deep navy.
 * Do not add a white-on-orange variant: it fails WCAG AA at 2.6:1.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'navy' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-orange text-navy hover:bg-orange-deep',
  secondary: 'border border-navy/25 bg-white text-navy hover:border-navy/60',
  navy: 'bg-navy text-cream hover:bg-navy-soft',
  ghost: 'text-navy underline decoration-orange decoration-2 underline-offset-4 hover:decoration-navy',
}

const SIZES: Record<ButtonSize, string> = {
  // 44px minimum height keeps touch targets usable.
  sm: 'min-h-9 px-3 py-1.5 text-sm',
  md: 'min-h-11 px-5 py-2.5 text-base',
  lg: 'min-h-12 px-6 py-3 text-lg',
}

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className)
}

type StyleProps = { variant?: ButtonVariant; size?: ButtonSize }

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<typeof Link> & StyleProps): ReactElement {
  return <Link {...props} className={buttonClasses(variant, size, className)} />
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & StyleProps): ReactElement {
  return <button {...props} type={type} className={buttonClasses(variant, size, className)} />
}
