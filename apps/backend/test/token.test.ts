import { beforeAll, describe, expect, it } from 'vitest'
import { createOrderToken, verifyOrderToken } from '../src/lib/tkm/token'

/**
 * The order token is the only credential a guest has. These tests pin the parts
 * that must never regress: it is bound to one order id, it expires, and a
 * tampered signature is rejected.
 */

const SECRET = 'test-secret-that-is-long-enough-for-hmac-0123456789'
const ORDER_ID = 'order_01M9PPAKMZX40SNSFQFMS6J584'

beforeAll(() => {
  process.env.ORDER_TOKEN_SECRET = SECRET
})

describe('order tokens', () => {
  it('round-trips a valid token', () => {
    const token = createOrderToken(ORDER_ID)
    expect(verifyOrderToken(token, ORDER_ID)).toBe(true)
  })

  it('refuses the token for a different order', () => {
    const token = createOrderToken(ORDER_ID)
    expect(verifyOrderToken(token, 'order_01M9PPAKMZX40SNSFQFMS6J999')).toBe(false)
  })

  it('refuses a changed signature', () => {
    const token = createOrderToken(ORDER_ID)
    const tampered = token.slice(0, -2) + (token.endsWith('AA') ? 'BB' : 'AA')
    expect(verifyOrderToken(tampered, ORDER_ID)).toBe(false)
  })

  it('refuses an expired token', () => {
    const now = Date.now()
    const token = createOrderToken(ORDER_ID, now)
    const thirtyOneDays = 31 * 24 * 60 * 60 * 1000
    expect(verifyOrderToken(token, ORDER_ID, now + thirtyOneDays)).toBe(false)
  })

  it('refuses malformed tokens without throwing', () => {
    expect(verifyOrderToken('', ORDER_ID)).toBe(false)
    expect(verifyOrderToken('a.b', ORDER_ID)).toBe(false)
    expect(verifyOrderToken(`${ORDER_ID}.not-a-number.abc`, ORDER_ID)).toBe(false)
    expect(verifyOrderToken(`${ORDER_ID}.9999999999`, ORDER_ID)).toBe(false)
  })

  it('fails closed when the secret is missing', () => {
    const previous = process.env.ORDER_TOKEN_SECRET
    delete process.env.ORDER_TOKEN_SECRET
    try {
      expect(() => createOrderToken(ORDER_ID)).toThrow(/ORDER_TOKEN_SECRET/)
    } finally {
      process.env.ORDER_TOKEN_SECRET = previous
    }
  })
})
