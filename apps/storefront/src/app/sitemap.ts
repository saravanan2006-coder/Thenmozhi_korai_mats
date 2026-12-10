import type { MetadataRoute } from 'next'
import { publicEnv } from '@/lib/env'
import { listProducts } from '@/lib/medusa'

/**
 * The sitemap is generated from the live catalogue, so a new product is
 * discoverable without a deploy. It is rendered per request: a build machine
 * without the backend must not publish an empty sitemap for an hour.
 */
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.siteUrl.replace(/\/$/, '')

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/shop`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/custom-size`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/size-guide`, changeFrequency: 'monthly', priority: 0.6 },
  ]

  try {
    const data = await listProducts({ limit: 100 })
    const productPages: MetadataRoute.Sitemap = data.products.map((product) => ({
      url: `${base}/shop/${product.handle}`,
      changeFrequency: 'weekly',
      priority: 0.8,
    }))
    return [...staticPages, ...productPages]
  } catch (error) {
    console.error('Sitemap could not load products', error)
    return staticPages
  }
}
