import { describe, expect, it } from 'vitest'
import {
  applyDiscount,
  assertPaise,
  formatINR,
  multiplyPaise,
  parseRupeesToPaise,
  roundToRupee,
  sumPaise,
} from '../src/money'

describe('formatINR', () => {
  it('formats whole rupees with Indian digit grouping', () => {
    expect(formatINR(149900)).toBe('₹1,499')
    expect(formatINR(10000000)).toBe('₹1,00,000')
  })

  it('shows paise only when they are non-zero', () => {
    expect(formatINR(149950)).toBe('₹1,499.50')
    expect(formatINR(149900)).toBe('₹1,499')
  })

  it('can omit the symbol', () => {
    expect(formatINR(149900, { withSymbol: false })).toBe('1,499')
  })

  it('rejects floats and negatives', () => {
    expect(() => formatINR(10.5)).toThrow(/integer/)
    expect(() => formatINR(-1)).toThrow(/negative/)
  })
})

describe('parseRupeesToPaise', () => {
  it('parses common admin input', () => {
    expect(parseRupeesToPaise('1,499')).toBe(149900)
    expect(parseRupeesToPaise('1499.5')).toBe(149950)
    expect(parseRupeesToPaise('₹1499.50')).toBe(149950)
  })

  it('rejects more precision than paise', () => {
    expect(() => parseRupeesToPaise('1499.999')).toThrow(/valid rupee/)
  })

  it('rejects junk', () => {
    expect(() => parseRupeesToPaise('free')).toThrow()
    expect(() => parseRupeesToPaise('-10')).toThrow()
  })
})

describe('integer arithmetic', () => {
  it('sums and multiplies without drift', () => {
    expect(sumPaise(10, 20, 30)).toBe(60)
    expect(multiplyPaise(19900, 3)).toBe(59700)
  })

  it('guards implausible amounts', () => {
    expect(() => assertPaise(Number.MAX_SAFE_INTEGER)).toThrow(/implausibly large/)
  })

  it('never discounts below zero', () => {
    expect(applyDiscount(10000, 2500)).toBe(7500)
    expect(() => applyDiscount(10000, 10001)).toThrow(/cannot exceed/)
  })

  it('rounds to a whole rupee', () => {
    expect(roundToRupee(149949)).toBe(149900)
    expect(roundToRupee(149950)).toBe(150000)
  })
})
