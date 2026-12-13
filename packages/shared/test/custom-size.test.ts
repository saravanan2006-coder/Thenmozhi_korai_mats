import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CUSTOM_SIZE_LIMITS,
  areaSqFt,
  formatDimensionsCm,
  quoteCustomSize,
} from '../src/custom-size'

// ₹500 per square foot, stored as paise.
const RATE = 50000

describe('areaSqFt', () => {
  it('treats a 3 x 6 ft mat as 18 square feet', () => {
    // 91 x 183 cm is the metric label for a nominal 3 x 6 ft mat, so it is
    // slightly under 18 sq ft; the small difference is expected.
    expect(areaSqFt(91, 183)).toBeCloseTo(17.93, 1)
  })
})

describe('quoteCustomSize', () => {
  it('prices a 3 x 6 ft mat from the admin rate', () => {
    const quote = quoteCustomSize({ widthCm: 91, lengthCm: 183, ratePaisePerSqFt: RATE })
    expect(quote.areaSqFt).toBeCloseTo(17.93, 1)
    expect(quote.pricePaise).toBe(896300)
    expect(quote.requiresManualQuote).toBe(false)
  })

  it('rounds to a whole rupee so the customer never sees stray paise', () => {
    const quote = quoteCustomSize({ widthCm: 100, lengthCm: 180, ratePaisePerSqFt: 33333 })
    expect(quote.pricePaise % 100).toBe(0)
  })

  it('asks for a manual quote when no rate is configured', () => {
    const quote = quoteCustomSize({ widthCm: 91, lengthCm: 183, ratePaisePerSqFt: 0 })
    expect(quote.requiresManualQuote).toBe(true)
    expect(quote.pricePaise).toBe(0)
  })

  it('rejects dimensions outside the admin limits', () => {
    expect(() =>
      quoteCustomSize({ widthCm: 10, lengthCm: 183, ratePaisePerSqFt: RATE }),
    ).toThrow(/width/)
    expect(() =>
      quoteCustomSize({ widthCm: 91, lengthCm: 6000, ratePaisePerSqFt: RATE }),
    ).toThrow(/length/)
  })

  it('accepts the owner maximum of 6 x 4 ft in either orientation', () => {
    for (const [widthCm, lengthCm] of [
      [122, 183],
      [183, 122],
    ] as const) {
      const quote = quoteCustomSize({ widthCm, lengthCm, ratePaisePerSqFt: RATE })
      expect(quote.requiresManualQuote).toBe(false)
      expect(quote.pricePaise).toBeGreaterThan(0)
    }
  })

  it('rejects anything larger than 6 x 4 ft', () => {
    // 183 x 183 is inside the per-field bounds but its shorter side is 6 ft.
    expect(() => quoteCustomSize({ widthCm: 183, lengthCm: 183, ratePaisePerSqFt: RATE })).toThrow(
      /shorter side.*122 cm/i,
    )
    expect(() => quoteCustomSize({ widthCm: 130, lengthCm: 180, ratePaisePerSqFt: RATE })).toThrow(
      /shorter side.*122 cm/i,
    )
  })

  it('rejects an implausibly large area even when the dimensions look valid', () => {
    expect(() =>
      quoteCustomSize({
        widthCm: 122,
        lengthCm: 183,
        ratePaisePerSqFt: RATE,
        limits: { ...DEFAULT_CUSTOM_SIZE_LIMITS, maxAreaSqFt: 20 },
      }),
    ).toThrow(/stop at 20 sq ft/)
  })

  it('rejects non-numeric input', () => {
    expect(() =>
      quoteCustomSize({ widthCm: Number.NaN, lengthCm: 183, ratePaisePerSqFt: RATE }),
    ).toThrow(/numbers/)
  })
})

describe('formatDimensionsCm', () => {
  it('uses the multiplication sign the catalogue uses', () => {
    expect(formatDimensionsCm(91, 183)).toBe('91 × 183 cm')
  })
})
