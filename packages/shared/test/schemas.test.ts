import { describe, expect, it } from 'vitest'
import { addressSchema, indianMobileSchema, pincodeSchema } from '../src/schemas/address'
import { cartLineSchema } from '../src/schemas/cart'
import { utrSchema } from '../src/schemas/upi'
import { bulkQuoteSchema } from '../src/schemas/quote'
import { reviewSchema } from '../src/schemas/review'

const goodAddress = {
  fullName: 'Saravanan K',
  phone: '9876543210',
  line1: '12, Gandhi Street',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: '600001',
}

describe('pincode', () => {
  it('accepts a real pincode', () => {
    expect(pincodeSchema.parse('600001')).toBe('600001')
  })

  it('rejects a leading zero, short or long pincode', () => {
    expect(pincodeSchema.safeParse('012345').success).toBe(false)
    expect(pincodeSchema.safeParse('60001').success).toBe(false)
    expect(pincodeSchema.safeParse('6000012').success).toBe(false)
  })
})

describe('phone', () => {
  it('strips spaces and dashes', () => {
    expect(indianMobileSchema.parse('98765 43210')).toBe('9876543210')
    expect(indianMobileSchema.parse('98765-43210')).toBe('9876543210')
  })

  it('rejects a number that cannot be an Indian mobile', () => {
    expect(indianMobileSchema.safeParse('1234567890').success).toBe(false)
    expect(indianMobileSchema.safeParse('987654321').success).toBe(false)
  })
})

describe('address', () => {
  it('accepts a complete address', () => {
    expect(addressSchema.parse(goodAddress).pincode).toBe('600001')
  })

  it('rejects a state that is not in the list', () => {
    expect(addressSchema.safeParse({ ...goodAddress, state: 'Atlantis' }).success).toBe(false)
  })

  it('rejects an overlong name', () => {
    expect(addressSchema.safeParse({ ...goodAddress, fullName: 'x'.repeat(81) }).success).toBe(false)
  })
})

describe('cart line', () => {
  it('accepts a catalogue variant line', () => {
    expect(cartLineSchema.safeParse({ variantId: 'variant_123', quantity: 2 }).success).toBe(true)
  })

  it('accepts a custom-size line', () => {
    expect(
      cartLineSchema.safeParse({ quantity: 1, customSize: { widthCm: 91, lengthCm: 183 } }).success,
    ).toBe(true)
  })

  it('rejects a line that is both or neither', () => {
    expect(
      cartLineSchema.safeParse({
        variantId: 'variant_123',
        quantity: 1,
        customSize: { widthCm: 91, lengthCm: 183 },
      }).success,
    ).toBe(false)
    expect(cartLineSchema.safeParse({ quantity: 1 }).success).toBe(false)
  })

  it('rejects a zero or excessive quantity', () => {
    expect(cartLineSchema.safeParse({ variantId: 'v', quantity: 0 }).success).toBe(false)
    expect(cartLineSchema.safeParse({ variantId: 'v', quantity: 11 }).success).toBe(false)
  })
})

describe('UPI proof', () => {
  it('accepts exactly 12 digits', () => {
    expect(utrSchema.parse('123456789012')).toBe('123456789012')
  })

  it('rejects 11 or 13 digits, letters and spaces', () => {
    expect(utrSchema.safeParse('12345678901').success).toBe(false)
    expect(utrSchema.safeParse('1234567890123').success).toBe(false)
    expect(utrSchema.safeParse('12345678901A').success).toBe(false)
    expect(utrSchema.safeParse('1234 5678 9012').success).toBe(false)
  })
})

describe('bulk quote', () => {
  const good = {
    businessName: 'Hotel Example',
    contactName: 'Meena R',
    email: 'meena@example.com',
    phone: '9876543210',
    city: 'Madurai',
    state: 'Tamil Nadu',
    pincode: '625001',
    quantityUnits: 50,
    turnstileToken: 'token',
  }

  it('accepts a plausible request', () => {
    expect(bulkQuoteSchema.safeParse(good).success).toBe(true)
  })

  it('rejects zero quantity', () => {
    expect(bulkQuoteSchema.safeParse({ ...good, quantityUnits: 0 }).success).toBe(false)
  })
})

describe('review', () => {
  const good = {
    productId: 'prod_123',
    authorName: 'Priya',
    rating: 5,
    body: 'Fits the room well and looks neat after a week.',
    turnstileToken: 'token',
  }

  it('accepts a review within bounds', () => {
    expect(reviewSchema.safeParse(good).success).toBe(true)
  })

  it('rejects a rating outside 1-5 and a body that is too short', () => {
    expect(reviewSchema.safeParse({ ...good, rating: 6 }).success).toBe(false)
    expect(reviewSchema.safeParse({ ...good, body: 'good' }).success).toBe(false)
  })
})
