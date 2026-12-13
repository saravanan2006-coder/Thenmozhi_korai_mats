import 'server-only'
import { z } from 'zod'
import { serverEnv } from './env'
import {
  type MedusaProduct,
  type MedusaProductList,
  type MedusaRegionList,
} from './medusa-types'

/**
 * The only way the storefront talks to Medusa.
 *
 * Rules:
 *  - server-side only (the publishable key stays out of the browser bundle)
 *  - bounded timeout, so a slow backend cannot hold a page render forever
 *  - catalogue reads are cached for 60s and tagged, so an admin publish can
 *    revalidate them on demand in Phase 6
 *  - errors are typed, never returned as HTML
 */

export class MedusaError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId: string | null,
    /** The backend's safe, user-facing error sentence, when it sent one. */
    readonly detail: string | null = null,
  ) {
    super(message)
    this.name = 'MedusaError'
  }
}

/** Read `{ error }` or `{ message }` from a failed response without trusting it. */
async function safeErrorDetail(response: Response): Promise<string | null> {
  try {
    const text = await response.text()
    if (!text || text.length > 2_000) return null
    const parsed = JSON.parse(text) as { error?: unknown; message?: unknown }
    const value = parsed.error ?? parsed.message
    return typeof value === 'string' && value.length > 0 && value.length <= 500 ? value : null
  } catch {
    return null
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

  if (!env.MEDUSA_PUBLISHABLE_KEY) {
    // Fail with a sentence a human can act on, rather than letting Medusa
    // answer 400 "publishable API key required" and bury the real cause.
    throw new MedusaError('MEDUSA_PUBLISHABLE_KEY is not set for the storefront', 500, null)
  }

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
      await safeErrorDetail(response),
    )
  }

  return (await response.json()) as T
}

/**
 * Every field the product views render. `*variants` already contains the
 * calculated price when a region is supplied; `*variants.options` is needed to
 * split size and colour without a second request per product.
 */
export const PRODUCT_FIELDS = [
  'id',
  'title',
  'handle',
  'description',
  'thumbnail',
  '*images',
  '*categories',
  '*variants',
  '*variants.options',
  'metadata',
].join(',')

export const CATALOGUE_REVALIDATE_SECONDS = 60
export const CATALOGUE_TAG = 'products'

/**
 * The INR region id is needed for calculated prices. Cached for an hour: a
 * region is created once, by the seed, and does not change per request.
 */
let regionPromise: Promise<string> | null = null

export function getInrRegionId(): Promise<string> {
  regionPromise ??= (async () => {
    const data = await medusaFetch<MedusaRegionList>('/store/regions?limit=20', {
      revalidate: 3600,
      tags: ['regions'],
    })
    const region = data.regions.find((candidate) => candidate.currency_code === 'inr')
    if (!region) {
      throw new MedusaError('No INR region is configured in Medusa', 500, null)
    }
    return region.id
  })().catch((error: unknown) => {
    // Do not cache a failure: the next request should retry.
    regionPromise = null
    throw error
  })

  return regionPromise
}

export async function listProducts(input: {
  q?: string
  limit?: number
  offset?: number
}): Promise<MedusaProductList> {
  const regionId = await getInrRegionId()
  const params = new URLSearchParams({
    region_id: regionId,
    fields: PRODUCT_FIELDS,
    limit: String(Math.min(Math.max(input.limit ?? 24, 1), 100)),
    offset: String(Math.max(input.offset ?? 0, 0)),
  })

  const query = input.q?.trim()
  if (query) params.set('q', query.slice(0, 80))

  return medusaFetch<MedusaProductList>(`/store/products?${params.toString()}`, {
    revalidate: CATALOGUE_REVALIDATE_SECONDS,
    tags: [CATALOGUE_TAG],
  })
}

export async function getProductByHandle(handle: string): Promise<MedusaProduct | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(handle)) return null

  const regionId = await getInrRegionId()
  const params = new URLSearchParams({
    handle,
    region_id: regionId,
    fields: PRODUCT_FIELDS,
    limit: '1',
  })

  const data = await medusaFetch<MedusaProductList>(`/store/products?${params.toString()}`, {
    revalidate: CATALOGUE_REVALIDATE_SECONDS,
    tags: [CATALOGUE_TAG],
  })

  return data.products[0] ?? null
}

/** Visitor-safe settings, validated again on this side of the wire. */
const publicSettingsSchema = z.object({
  settings: z.object({
    custom_size_rate_paise_per_sqft: z.number().int().nonnegative().nullable(),
    custom_size_max_short_side_cm: z.number().int().positive().nullable(),
    custom_size_max_long_side_cm: z.number().int().positive().nullable(),
    custom_size_max_area_sqft: z.number().int().positive().nullable(),
    cod_max_paise: z.number().int().nonnegative().nullable(),
    return_window_days: z.number().int().nonnegative().nullable(),
  }),
})

export type PublicSettings = z.infer<typeof publicSettingsSchema>['settings']

export async function getPublicSettings(): Promise<PublicSettings> {
  const data = await medusaFetch<unknown>('/store/tkm/settings', {
    revalidate: 60,
    tags: ['settings'],
  })

  const parsed = publicSettingsSchema.safeParse(data)
  if (!parsed.success) {
    throw new MedusaError('Store settings response did not match the expected shape', 502, null)
  }

  return parsed.data.settings
}
