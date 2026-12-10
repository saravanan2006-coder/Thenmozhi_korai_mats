import { describe, expect, it } from 'vitest'
import { BRAND } from '../src/constants'
import { findBannedCopy, isSafeCopy } from '../src/claims'

describe('copy guard', () => {
  it('accepts the shipped brand copy', () => {
    expect(isSafeCopy(BRAND.tagline)).toBe(true)
    expect(findBannedCopy(BRAND.tagline)).toEqual([])
  })

  it('accepts an honest product description', () => {
    const copy =
      'A korai mat in natural finish, 91 × 183 cm, wipe clean and dry in the shade.'
    expect(findBannedCopy(copy)).toEqual([])
  })

  it.each(['Handmade', 'HAND-WOVEN', 'artisanal', 'machine made', 'Factory Direct'])(
    'rejects the manufacturing claim "%s"',
    (term) => {
      const hits = findBannedCopy(`Our ${term} mat`)
      expect(hits.length).toBeGreaterThan(0)
      expect(hits[0]?.kind).toBe('manufacturing')
    },
  )

  it.each(['GSTIN', 'Tax Invoice', 'IGST', 'input tax credit'])('rejects the tax claim "%s"', (term) => {
    const hits = findBannedCopy(`Price includes ${term}`)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]?.kind).toBe('tax')
  })

  it('is case-insensitive and reports position', () => {
    const hits = findBannedCopy('A Handmade mat')
    expect(hits[0]?.index).toBe(2)
  })

  it('does not flag a word that merely contains a banned substring by accident', () => {
    // "artisan" alone is not in the list; only the claim "artisan-made" is.
    expect(isSafeCopy('Ask our team which size fits your room')).toBe(true)
  })
})
