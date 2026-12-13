import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CUSTOM_SIZE_LIMITS,
  areaSqFt,
  majorToPaise,
  paiseToMajor,
  quoteCustomSize,
  roundToRupee,
} from '../src/lib/tkm/pricing'

/**
 * Medusa can hand back money as a number, a numeric string, or a BigNumber-like
 * object. If any of these ever slips through as NaN, a cart or order total
 * becomes 0 and the shop undercharges. These tests pin the conversion.
 */
describe('majorToPaise', () => {
  it('converts numbers, strings and BigNumber-like objects', () => {
    expect(majorToPaise(1299)).toBe(129900)
    expect(majorToPaise('1299')).toBe(129900)
    expect(majorToPaise({ value: '1299' })).toBe(129900)
    expect(majorToPaise({ numeric: 1299 })).toBe(129900)
    expect(majorToPaise(0)).toBe(0)
  })

  it('rounds to the nearest paise without floating-point drift', () => {
    expect(majorToPaise(1299.99)).toBe(129999)
    expect(majorToPaise('0.1')).toBe(10)
    expect(majorToPaise(19.99)).toBe(1999)
  })

  it('throws on negative, NaN or unusable values', () => {
    expect(() => majorToPaise(-1)).toThrow()
    expect(() => majorToPaise(Number.NaN)).toThrow()
    expect(() => majorToPaise('')).toThrow()
    expect(() => majorToPaise('   ')).toThrow()
    expect(() => majorToPaise({ value: '' })).toThrow()
    expect(() => majorToPaise({ value: 'nope' })).toThrow()
  })
})

describe('paise boundaries', () => {
  it('converts paise back to Medusa major units', () => {
    expect(paiseToMajor(129900)).toBe(1299)
    expect(paiseToMajor(1)).toBe(0.01)
    expect(() => paiseToMajor(-1)).toThrow()
    expect(() => paiseToMajor(1.5)).toThrow()
  })

  it('rounds to a whole rupee', () => {
    expect(roundToRupee(1234)).toBe(1200)
    expect(roundToRupee(1250)).toBe(1300)
  })
})

describe('custom-size quotes', () => {
  it('prices 6 x 4 ft at the admin rate, in either orientation', () => {
    const portrait = quoteCustomSize({
      widthCm: 122,
      lengthCm: 183,
      ratePaisePerSqFt: 45000,
    })
    const landscape = quoteCustomSize({
      widthCm: 183,
      lengthCm: 122,
      ratePaisePerSqFt: 45000,
    })

    expect(portrait.widthCm).toBe(122)
    expect(portrait.lengthCm).toBe(183)
    expect(portrait.pricePaise).toBe(landscape.pricePaise)
    // 122 x 183 cm is 24.02 sq ft, not exactly 24: the quote prices the real
    // centimetre size shown to the customer.
    expect(portrait.pricePaise).toBe(roundToRupee(Math.round(areaSqFt(122, 183) * 45000)))
  })

  it('refuses a mat without a rate instead of inventing a price', () => {
    const quote = quoteCustomSize({
      widthCm: 100,
      lengthCm: 150,
      ratePaisePerSqFt: null,
    })
    expect(quote.requiresManualQuote).toBe(true)
    expect(quote.pricePaise).toBe(0)
  })

  it('rejects a side over 183 cm and a short side over 122 cm', () => {
    expect(() =>
      quoteCustomSize({ widthCm: 100, lengthCm: 184, ratePaisePerSqFt: 45000 }),
    ).toThrow(/Length must be between/)
    expect(() =>
      quoteCustomSize({ widthCm: 123, lengthCm: 150, ratePaisePerSqFt: 45000 }),
    ).toThrow(/shorter side/)
  })

  it('rejects fractions and below-minimum sizes', () => {
    expect(() =>
      quoteCustomSize({ widthCm: 100.5, lengthCm: 150, ratePaisePerSqFt: 45000 }),
    ).toThrow(/whole centimetres/)
    expect(() =>
      quoteCustomSize({ widthCm: 39, lengthCm: 150, ratePaisePerSqFt: 45000 }),
    ).toThrow()
  })

  it('keeps the documented defaults', () => {
    expect(DEFAULT_CUSTOM_SIZE_LIMITS.maxShortSideCm).toBe(122)
    expect(DEFAULT_CUSTOM_SIZE_LIMITS.maxLongSideCm).toBe(183)
    expect(DEFAULT_CUSTOM_SIZE_LIMITS.maxAreaSqFt).toBe(25)
  })
})
