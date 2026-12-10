import type { ComponentProps, ReactElement } from 'react'
import { cn } from '@/lib/cn'

/** A paper-like surface used for cards and panels. */
export function Card({ className, ...props }: ComponentProps<'div'>): ReactElement {
  return (
    <div
      {...props}
      className={cn('rounded-card border border-sand bg-white shadow-card', className)}
    />
  )
}

export function CardBody({ className, ...props }: ComponentProps<'div'>): ReactElement {
  return <div {...props} className={cn('p-5 sm:p-6', className)} />
}
