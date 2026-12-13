import type { MedusaProduct, MedusaVariant } from './medusa-types'

/**
 * Pure catalogue logic: Medusa response -> what a page renders, plus the
 * size/colour filtering and query parsing. No network, no React, no database,
 * so it is unit-tested directly.
 *
 * Money: Medusa v2 stores price amounts in major currency units (1299 = ₹1,299).
 * Everything else in this project is integer paise, so conversion happens once,
 * here, with rounding at the boundary.
 */

export const PAGE_SIZE = 12
/** Hard cap on products fetched for one filtered view. Keeps a bad query cheap. */
export const MAX_PRODUCTS = 100

export interface VariantView {
  id: string
  title: string
  size: string
  colour: string
  design: string
  /** null when the admin has not priced this variant yet. */
  pricePaise: number | null
}

export interface ProductView {
  id: string
  title: string
  handle: string
  description: string
  imageUrl: string | null
  categoryNames: string[]
  design: string
  sizes: string[]
  colours: string[]
  variants: VariantView[]
  minPricePaise: number | null
  maxPricePaise: number | null
  /** Per-mat rate from the admin; null means "ask for a custom quote". */
  customSizeRatePaisePerSqFt: number | null
}

/** Read an admin metadata number without trusting its type or range. */
export function readCustomSizeRate(metadata: Record<string, unknown> | null | undefined): number | null {
  const raw = metadata?.custom_size_rate_paise_per_sqft
  const value = typeof raw === 'string' ? Number(raw) : raw
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null
}

export function medusaAmountToPaise(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`calculated price must be a finite non-negative number, got ${amount}`)
  }
  // Medusa may return decimals such as 1299.5; paise must be an integer.
  const paise = Math.round(amount * 100)
  if (!Number.isSafeInteger(paise)) {
    throw new Error(`calculated price is too large: ${amount}`)
  }
  return paise
}

function optionValue(variant: MedusaVariant, pattern: RegExp): string {
  for (const option of variant.options ?? []) {
    const title = option.option?.title ?? ''
    if (pattern.test(title)) return option.value.trim()
  }
  return ''
}

function splitVariantTitle(variant: MedusaVariant): string[] {
  return (variant.title ?? '')
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}

function priceRange(variants: VariantView[]): { min: number | null; max: number | null } {
  const prices = variants
    .map((variant) => variant.pricePaise)
    .filter((price): price is number => price !== null)
  if (prices.length === 0) return { min: null, max: null }
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

export function toProductView(product: MedusaProduct): ProductView {
  const titleParts = product.variants?.[0] ? splitVariantTitle(product.variants[0]) : []

  const variants: VariantView[] = (product.variants ?? []).map((variant) => {
    const parts = splitVariantTitle(variant)
    const size = optionValue(variant, /size/i) || parts[0] || 'Standard'
    const colour = optionValue(variant, /colou?r/i) || parts[1] || ''
    const design = optionValue(variant, /design|pattern/i) || parts[2] || ''

    return {
      id: variant.id,
      title: variant.title ?? [size, colour].filter(Boolean).join(' / '),
      size,
      colour,
      design,
      pricePaise:
        variant.calculated_price && variant.calculated_price.currency_code.toLowerCase() === 'inr'
          ? medusaAmountToPaise(variant.calculated_price.calculated_amount)
          : null,
    }
  })

  const { min, max } = priceRange(variants)

  return {
    id: product.id,
    title: product.title,
    handle: product.handle,
    description: product.description ?? '',
    imageUrl: product.thumbnail ?? product.images?.[0]?.url ?? null,
    categoryNames: (product.categories ?? []).map((category) => category.name),
    design: unique(variants.map((variant) => variant.design))[0] ?? titleParts[2] ?? '',
    sizes: unique(variants.map((variant) => variant.size)),
    colours: unique(variants.map((variant) => variant.colour)),
    variants,
    minPricePaise: min,
    maxPricePaise: max,
    customSizeRatePaisePerSqFt: readCustomSizeRate(product.metadata),
  }
}

export interface CatalogueFilters {
  q?: string
  size?: string
  colour?: string
  page: number
}

/**
 * Filter a product's variants by size and colour. The product disappears when
 * no variant matches both, so a filter never shows a mat it cannot sell in that
 * combination. The price range narrows to the matching variants.
 */
export function filterVariants(
  product: ProductView,
  filters: Pick<CatalogueFilters, 'size' | 'colour'>,
): ProductView | null {
  const variants = product.variants.filter(
    (variant) =>
      (!filters.size || variant.size === filters.size) &&
      (!filters.colour || variant.colour === filters.colour),
  )

  if (variants.length === 0) return null

  const { min, max } = priceRange(variants)
  return { ...product, variants, minPricePaise: min, maxPricePaise: max }
}

export function filterProducts(
  products: ProductView[],
  filters: Pick<CatalogueFilters, 'size' | 'colour'>,
): ProductView[] {
  return products
    .map((product) => filterVariants(product, filters))
    .filter((product): product is ProductView => product !== null)
}

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}

/**
 * Query strings are untrusted input. Every value is trimmed and length-capped;
 * an invalid page number falls back to 1 instead of throwing a 500.
 */
export function parseCatalogueFilters(
  searchParams: Record<string, string | string[] | undefined>,
): CatalogueFilters {
  const text = (value: string | string[] | undefined, max: number): string | undefined => {
    const raw = first(value)?.trim()
    return raw ? raw.slice(0, max) : undefined
  }

  const rawPage = first(searchParams.page)
  const pageNumber = rawPage ? Number.parseInt(rawPage, 10) : 1
  const page =
    Number.isSafeInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 50 ? pageNumber : 1

  return {
    q: text(searchParams.q, 80),
    size: text(searchParams.size, 40),
    colour: text(searchParams.colour, 40),
    page,
  }
}

/** Build a /shop URL that keeps the other filters when paging. */
export function catalogueHref(filters: Partial<CatalogueFilters>): string {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.size) params.set('size', filters.size)
  if (filters.colour) params.set('colour', filters.colour)
  if (filters.page && filters.page > 1) params.set('page', String(filters.page))
  const query = params.toString()
  return query ? `/shop?${query}` : '/shop'
}
