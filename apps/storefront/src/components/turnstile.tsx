import type { ReactElement } from 'react'

/**
 * Cloudflare Turnstile, rendered locally.
 *
 * The script is ours to place, and it carries the page's CSP nonce. Turnstile
 * injects `cf-turnstile-response` into the surrounding form on success; the
 * Server Action reads that field and the backend verifies it.
 *
 * On checkout and order pages only, middleware allows challenges.cloudflare.com
 * for scripts, frames and connections. Every other page remains strict.
 */

export function TurnstileScript({ nonce }: { nonce: string }): ReactElement {
  return (
    <script
      src="https://challenges.cloudflare.com/turnstile/v0/api.js"
      async
      defer
      nonce={nonce}
    />
  )
}

export function TurnstileWidget({ siteKey }: { siteKey: string }): ReactElement {
  if (!siteKey) {
    return (
      <p className="rounded-md border border-orange-ink/40 bg-white p-3 text-sm text-orange-ink">
        Verification is not configured. Please contact the shop before ordering.
      </p>
    )
  }

  return (
    <div className="min-h-[65px]">
      <div
        className="cf-turnstile"
        data-sitekey={siteKey}
        data-theme="light"
        data-size="flexible"
        data-action="checkout"
      />
    </div>
  )
}
