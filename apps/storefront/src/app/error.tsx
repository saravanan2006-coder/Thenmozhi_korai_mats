'use client'

import Link from 'next/link'
import type { ReactElement } from 'react'
import { Button } from '@/components/ui/button'

/**
 * Last-resort error boundary. It shows no stack trace, no request id and no
 * backend detail: those belong in the server log, not in a visitor's browser.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}): ReactElement {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">Error</p>
      <h1 className="mt-3 text-3xl font-bold text-navy sm:text-4xl">Something went wrong.</h1>
      <p className="mt-3 text-ink-muted">
        The page could not be loaded. You can try again; if it keeps happening, please come back in a
        little while. No payment or order is created by loading a page.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-navy/25 bg-white px-5 py-2.5 font-semibold text-navy hover:border-navy/60"
        >
          Go to the home page
        </Link>
      </div>
    </div>
  )
}
