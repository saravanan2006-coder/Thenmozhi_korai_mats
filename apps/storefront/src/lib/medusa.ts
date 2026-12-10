import 'server-only'
import { serverEnv } from './env'

/**
 * The only way the storefront talks to Medusa.
 *
 * Rules:
 *  - server-side only (the publishable key stays out of the browser bundle)
 *  - bounded timeout, so a slow backend cannot hold a page render forever
 *  - `cache: 'no-store'` by default: stock and prices must not be stale
 *  - errors are typed, never returned as HTML
 */
export class MedusaError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId: string | null,
  ) {
    super(message)
    this.name = 'MedusaError'
  }
}

export interface MedusaRequestOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>
  /** Next.js cache tag for on-demand revalidation of catalogue data. */
  tags?: string[]
  revalidate?: number | false
}

export async function medusaFetch<T>(
  path: string,
  options: MedusaRequestOptions = {},
): Promise<T> {
  const { headers = {}, tags, revalidate, ...init } = options
  const env = serverEnv()
  const url = new URL(path, env.MEDUSA_BACKEND_URL)

  const response = await fetch(url, {
    ...init,
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...(env.MEDUSA_PUBLISHABLE_KEY
        ? { 'x-publishable-api-key': env.MEDUSA_PUBLISHABLE_KEY }
        : {}),
      ...headers,
    },
    signal: AbortSignal.timeout(8_000),
    cache: revalidate === undefined ? 'no-store' : undefined,
    next: revalidate === undefined ? undefined : { revalidate, tags },
  })

  if (!response.ok) {
    throw new MedusaError(
      `Medusa request failed: ${init.method ?? 'GET'} ${path}`,
      response.status,
      response.headers.get('x-request-id'),
    )
  }

  return (await response.json()) as T
}
