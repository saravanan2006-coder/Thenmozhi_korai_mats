import Link from 'next/link'
import type { ReactElement } from 'react'

export interface Crumb {
  label: string
  href?: string
}

export function Breadcrumbs({ items }: { items: Crumb[] }): ReactElement {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="rounded-sm text-navy underline-offset-4 hover:underline hover:decoration-orange hover:decoration-2"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined} className="text-ink-muted">
                  {item.label}
                </span>
              )}
              {!isLast && (
                <span aria-hidden="true" className="text-sand">
                  /
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
