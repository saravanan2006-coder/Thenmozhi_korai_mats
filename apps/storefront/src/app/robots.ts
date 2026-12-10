import type { MetadataRoute } from 'next'
import { publicEnv } from '@/lib/env'

/**
 * Before launch this site is not public. Once it is, everything except the
 * checkout and API paths may be indexed; the admin dashboard is on a different
 * origin and is also blocked here as a second line of defence.
 */
export default function robots(): MetadataRoute.Robots {
  const base = publicEnv.siteUrl.replace(/\/$/, '')
  const isProduction = process.env.NODE_ENV === 'production'

  if (!isProduction) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin', '/cart', '/checkout', '/account'],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
