/**
 * Brand and product constants. Copy here is customer-facing: it must pass
 * `findBannedCopy` and must not mention production or tax. See claims.ts.
 */

export const BRAND = {
  name: 'THENMOZHI KORAI MATS',
  shortName: 'Thenmozhi',
  /** One honest line: what is sold and where. No superlatives, no claims. */
  tagline: 'Korai mats for homes and businesses across India',
  // Tamil-ready: the site structure reserves `ta` everywhere; copy lands later.
  locales: ['en', 'ta'] as const,
  defaultLocale: 'en' as const,
} as const

export type Locale = (typeof BRAND.locales)[number]

/** Tax-related strings must never be added to this file. */
export const CURRENCY = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
} as const

/** Contact-channel placeholders; the real values live in store_setting. */
export const SUPPORT_HOURS = 'Mon–Sat, 10:00–18:00 IST'
