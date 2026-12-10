import { describe, expect, it } from 'vitest'
import { isCodAllowed, quoteShipping, type ShippingZone } from '../src/shipping'

const tn: ShippingZone = {
  code: 'tn',
  name: 'Tamil Nadu',
  feePaise: 0,
  freeShippingThresholdPaise: 149900,
  etaMinDays: 2,
  etaMaxDays: 4,
  codAvailable: true,
  isActive: true,
}

const rest: ShippingZone = {
  code: 'rest',
  name: 'Rest of India',
  feePaise: 14900,
  freeShippingThresholdPaise: 199900,
  etaMinDays: 5,
  etaMaxDays: 8,
  codAvailable: true,
  isActive: true,
}

describe('quoteShipping', () => {
  it('charges the zone fee below the free threshold', () => {
    const quote = quoteShipping(rest, 100000)
    expect(quote).toMatchObject({ serviceable: true, feePaise: 14900, reason: 'ok' })
  })

  it('makes shipping free at exactly the threshold', () => {
    expect(quoteShipping(rest, 199900).feePaise).toBe(0)
    expect(quoteShipping(rest, 250000).feePaise).toBe(0)
  })

  it('refuses an inactive zone', () => {
    const quote = quoteShipping({ ...rest, isActive: false }, 100000)
    expect(quote.serviceable).toBe(false)
    expect(quote.feePaise).toBe(0)
    expect(quote.reason).toBe('zone_inactive')
  })

  it('does not offer COD when the zone disables it', () => {
    const quote = quoteShipping({ ...tn, codAvailable: false }, 50000, { paymentMethod: 'cod' })
    expect(quote.serviceable).toBe(true)
    expect(quote.codAvailable).toBe(false)
    expect(quote.reason).toBe('below_cod_minimum')
  })

  it('rejects a negative subtotal', () => {
    expect(() => quoteShipping(tn, -1)).toThrow(/negative/)
  })
})

describe('isCodAllowed', () => {
  it('allows COD under the cap', () => {
    expect(isCodAllowed({ zone: tn, totalPaise: 500000, codMaxPaise: 500000 })).toBe(true)
  })

  it('blocks COD above the cap', () => {
    expect(isCodAllowed({ zone: tn, totalPaise: 500001, codMaxPaise: 500000 })).toBe(false)
  })

  it('blocks COD for an inactive zone even under the cap', () => {
    expect(
      isCodAllowed({ zone: { codAvailable: true, isActive: false }, totalPaise: 100, codMaxPaise: 500000 }),
    ).toBe(false)
  })
})
