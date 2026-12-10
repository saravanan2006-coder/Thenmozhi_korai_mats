import Link from 'next/link'
import type { ReactElement } from 'react'
import { ButtonLink } from '@/components/ui/button'

export default function NotFound(): ReactElement {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">404</p>
      <h1 className="mt-3 text-3xl font-bold text-navy sm:text-4xl">That page is not here.</h1>
      <p className="mt-3 text-ink-muted">
        The address may be mistyped, or the mat may no longer be listed. Nothing has been ordered.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/shop">Browse mats</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Go to the home page
        </ButtonLink>
      </div>
      <p className="mt-6 text-sm text-ink-muted">
        Looking for a size? <Link href="/size-guide" className="underline underline-offset-4">Read the size guide</Link>.
      </p>
    </div>
  )
}
