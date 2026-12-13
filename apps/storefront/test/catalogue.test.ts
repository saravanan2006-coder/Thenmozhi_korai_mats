import { describe, expect, it } from 'vitest'
import {
  MAX_PRODUCTS,
  PAGE_SIZE,
  catalogueHref,
  filterProducts,
  medusaAmountToPaise,
  parseCatalogueFilters,
  readCustomSizeRate,
  toProductView,
} from '../src/lib/catalogue'
import type { MedusaProduct } from '../src/lib/medusa-types'

const product: MedusaProduct = {
  id: 'prod_1',
  title: 'Natural Weave Floor Mat',
  handle: 'natural-weave-floor-mat',
  description: 'A mat.',
  thumbnail: '/images/placeholder-mat.svg',
  categories: [{ id: 'cat', name: 'Mats', handle: 'mats' }],
  variants: [
    {
      id: 'v1',
      title: '3 x 6 ft / Natural / Plain weave',
      sku: 'SKU-1',
      options: [
        { value: '3 x 6 ft', option: { title: 'Size' } },
        { value: 'Natural', option: { title: 'Colour' } },
        { value: 'Plain weave', option: { title: 'Design' } },
      ],
      calculated_price: { calculated_amount: 1899, currency_code: 'inr' },
    },
    {
      id: 'v2',
      title: '4 x 6 ft / Coffee / Plain weave',
      sku: 'SKU-2',
      options: [
        { value: '4 x 6 ft', option: { title: 'Size' } },
        { value: 'Coffee', option: { title: 'Colour' } },
        { value: 'Plain weave', option: { title: 'Design' } },
      ],
      calculated_price: { calculated_amount: 2499, currency_code: 'inr' },
    },
    {
      id: 'v3',
      title: '2 x 6 ft / Natural',
      sku: 'SKU-3',
      options: [],
      calculated_price: null,
    },
  ],
}

describe('medusaAmountToPaise', () => {
  it('converts major units to integer paise', () => {
    expect(medusaAmountToPaise(1299)).toBe(129900)
    expect(medusaAmountToPaise(1299.5)).toBe(129950)
    expect(medusaAmountToPaise(0.01)).toBe(1)
  })

  it('rejects negative and non-finite amounts', () => {
    expect(() => medusaAmountToPaise(-1)).toThrow()
    expect(() => medusaAmountToPaise(Number.NaN)).toThrow()
    expect(() => medusaAmountToPaise(Number.POSITIVE_INFINITY)).toThrow()
  })
})

describe('toProductView', () => {
  it('splits size, colour and design from option titles', () => {
    const view = toProductView(product)
    expect(view.sizes).toEqual(['3 x 6 ft', '4 x 6 ft', '2 x 6 ft'])
    expect(view.colours).toEqual(['Natural', 'Coffee'])
    expect(view.design).toBe('Plain weave')
    expect(view.minPricePaise).toBe(189900)
    expect(view.maxPricePaise).toBe(249900)
    expect(view.categoryNames).toEqual(['Mats'])
  })

  it('keeps an unpriced variant visible but without a price', () => {
    const view = toProductView(product)
    const unpriced = view.variants.find((variant) => variant.id === 'v3')
    expect(unpriced?.pricePaise).toBeNull()
    expect(unpriced?.size).toBe('2 x 6 ft')
  })

  it('ignores a non-INR price rather than mislabeling it', () => {
    const view = toProductView({
      ...product,
      variants: [
        {
          id: 'usd',
          title: '3 x 6 ft / Natural',
          options: [],
          calculated_price: { calculated_amount: 20, currency_code: 'usd' },
        },
      ],
    })
    expect(view.variants[0]?.pricePaise).toBeNull()
    expect(view.minPricePaise).toBeNull()
  })

  it('falls back to splitting the variant title when option metadata is missing', () => {
    const view = toProductView({
      ...product,
      variants: [
        {
          id: 'plain',
          title: '5 x 7 ft / Indigo / Check',
          options: [],
          calculated_price: { calculated_amount: 3000, currency_code: 'inr' },
        },
      ],
    })
    expect(view.variants[0]).toMatchObject({
      size: '5 x 7 ft',
      colour: 'Indigo',
      design: 'Check',
    })
  })
})

describe('filterProducts', () => {
  const view = toProductView(product)

  it('returns the product when a variant matches both filters', () => {
    const filtered = filterProducts([view], { size: '4 x 6 ft', colour: 'Coffee' })
    expect(filtered).toHaveLength(1)
    expect(filtered[0]?.variants.map((variant) => variant.id)).toEqual(['v2'])
    expect(filtered[0]?.minPricePaise).toBe(249900)
  })

  it('returns nothing when size and colour never occur together', () => {
    expect(filterProducts([view], { size: '3 x 6 ft', colour: 'Coffee' })).toHaveLength(0)
  })

  it('filters by one dimension alone', () => {
    expect(filterProducts([view], { colour: 'Natural' })[0]?.variants.map((v) => v.id)).toEqual([
      'v1',
      'v3',
    ])
  })

  it('does not mutate the original view', () => {
    filterProducts([view], { size: '4 x 6 ft' })
    expect(view.variants).toHaveLength(3)
  })
})

describe('parseCatalogueFilters', () => {
  it('reads simple values and defaults the page', () => {
    expect(parseCatalogueFilters({ q: 'olive', size: '2 x 6 ft', colour: 'Natural' })).toEqual({
      q: 'olive',
      size: '2 x 6 ft',
      colour: 'Natural',
      page: 1,
    })
  })

  it('takes the first value when a parameter is repeated', () => {
    expect(parseCatalogueFilters({ size: ['2 x 6 ft', '4 x 6 ft'] }).size).toBe('2 x 6 ft')
  })

  it('caps untrusted lengths', () => {
    const parsed = parseCatalogueFilters({ q: 'x'.repeat(500), size: 's'.repeat(200) })
    expect(parsed.q).toHaveLength(80)
    expect(parsed.size).toHaveLength(40)
  })

  it('falls back to page 1 for junk, zero, negative and huge page numbers', () => {
    for (const page of ['abc', '0', '-3', '999999', '1.5', 'Infinity']) {
      expect(parseCatalogueFilters({ page }).page).toBe(1)
    }
  })

  it('ignores blank values', () => {
    expect(parseCatalogueFilters({ q: '   ', size: '' })).toEqual({
      q: undefined,
      size: undefined,
      colour: undefined,
      page: 1,
    })
  })
})

describe('catalogueHref', () => {
  it('omits defaults and encodes values', () => {
    expect(catalogueHref({})).toBe('/shop')
    expect(catalogueHref({ page: 1 })).toBe('/shop')
    expect(catalogueHref({ q: '2 x 6', page: 2 })).toBe('/shop?q=2+x+6&page=2')
  })

  it('round-trips through the parser', () => {
    const href = catalogueHref({ q: 'olive', size: '2 x 6 ft', colour: 'Natural', page: 3 })
    const params = Object.fromEntries(new URL(href, 'http://localhost').searchParams)
    expect(parseCatalogueFilters(params)).toEqual({
      q: 'olive',
      size: '2 x 6 ft',
      colour: 'Natural',
      page: 3,
    })
  })
})

describe('readCustomSizeRate', () => {
  it('accepts a positive integer paise rate from admin metadata', () => {
    expect(readCustomSizeRate({ custom_size_rate_paise_per_sqft: 45000 })).toBe(45000)
  })

  it('accepts the same value if the admin saved it as a numeric string', () => {
    expect(readCustomSizeRate({ custom_size_rate_paise_per_sqft: '45000' })).toBe(45000)
  })

  it('returns null for missing, zero, negative, fractional or non-numeric values', () => {
    for (const metadata of [
      null,
      undefined,
      {},
      { custom_size_rate_paise_per_sqft: 0 },
      { custom_size_rate_paise_per_sqft: -1 },
      { custom_size_rate_paise_per_sqft: 450.5 },
      { custom_size_rate_paise_per_sqft: 'not a number' },
    ]) {
      expect(readCustomSizeRate(metadata)).toBeNull()
    }
  })
})

describe('caps', () => {
  it('keeps the page size below the fetch cap', () => {
    expect(PAGE_SIZE).toBeLessThanOrEqual(MAX_PRODUCTS)
  })
})
