import 'server-only'
import { headers } from 'next/headers'
import type { ReactElement } from 'react'

/**
 * Structured data for search engines.
 *
 * The script is inline, so it carries the per-request CSP nonce from middleware.
 * `<` is escaped so a product name can never terminate the script element.
 */
export async function JsonLd({ data }: { data: Record<string, unknown> }): Promise<ReactElement> {
  const nonce = (await headers()).get('x-nonce') ?? undefined
  const json = JSON.stringify(data).replace(/</g, '\\u003c')

  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      // The JSON is produced above with `<` escaped; this is not raw user HTML.
      dangerouslySetInnerHTML={{ __html: json }}
    />
  )
}
