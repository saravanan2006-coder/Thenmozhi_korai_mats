import 'server-only'

/**
 * Medusa Store API response shapes, limited to the fields this storefront asks
 * for. They are hand-written on purpose: the admin-generated types are much
 * larger, and a field only exists here once a page actually renders it.
 */

export interface MedusaMoney {
  /** Major currency units, e.g. 1299 means ₹1,299. Converted to paise later. */
  calculated_amount: number
  currency_code: string
}

export interface MedusaVariantOption {
  value: string
  option?: { title: string } | null
}

export interface MedusaVariant {
  id: string
  title: string | null
  sku?: string | null
  options?: MedusaVariantOption[]
  calculated_price?: MedusaMoney | null
}

export interface MedusaProductImage {
  id?: string
  url: string
}

export interface MedusaProduct {
  id: string
  title: string
  handle: string
  description: string | null
  thumbnail: string | null
  images?: MedusaProductImage[] | null
  categories?: { id: string; name: string; handle: string }[] | null
  variants?: MedusaVariant[] | null
  /** Admin-editable product metadata, e.g. this mat's custom-size rate. */
  metadata?: Record<string, unknown> | null
}

export interface MedusaProductList {
  products: MedusaProduct[]
  count: number
  offset: number
  limit: number
}

export interface MedusaRegionList {
  regions: { id: string; name: string; currency_code: string }[]
}
