import { describe, expect, it } from 'vitest'
import {
  PALETTE,
  REQUIRED_CONTRAST_PAIRS,
  WCAG,
  contrastRatio,
  relativeLuminance,
} from '../src/color'

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance('#000000')).toBe(0)
    expect(relativeLuminance('#ffffff')).toBe(1)
  })

  it('rejects shorthand and named colours', () => {
    expect(() => relativeLuminance('#fff')).toThrow()
    expect(() => relativeLuminance('white')).toThrow()
  })
})

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for a colour with itself', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio(PALETTE.navy, PALETTE.navy)).toBeCloseTo(1, 10)
  })

  it('does not care about argument order', () => {
    expect(contrastRatio(PALETTE.cream, PALETTE.navy)).toBeCloseTo(
      contrastRatio(PALETTE.navy, PALETTE.cream),
      10,
    )
  })
})

describe('brand palette meets WCAG AA everywhere it is used', () => {
  for (const pair of REQUIRED_CONTRAST_PAIRS) {
    it(`${pair.name} is at least ${pair.minimum}:1`, () => {
      const ratio = contrastRatio(PALETTE[pair.foreground], PALETTE[pair.background])
      expect(ratio).toBeGreaterThanOrEqual(pair.minimum)
    })
  }

  it('documents why white on orange is forbidden', () => {
    // This is not a design preference: it is a measured accessibility failure.
    expect(contrastRatio(PALETTE.white, PALETTE.orange)).toBeLessThan(WCAG.AA_TEXT)
  })

  it('keeps every colour a valid six-digit hex', () => {
    for (const value of Object.values(PALETTE)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
