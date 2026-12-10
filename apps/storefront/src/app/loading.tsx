import type { ReactElement } from 'react'

/** Calm loading state; no spinner animation, so reduced-motion needs no override. */
export default function Loading(): ReactElement {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6" role="status">
      <p className="text-sm font-semibold uppercase tracking-widest text-ink-muted">Loading</p>
      <p className="mt-2 text-ink-muted">Fetching the current catalogue and prices.</p>
    </div>
  )
}
