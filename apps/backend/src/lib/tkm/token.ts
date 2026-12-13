import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Order access tokens.
 *
 * A guest order is reachable only with this token. It is an HMAC over the order
 * id and an expiry, so it cannot be guessed, and it is not stored in the
 * database: changing the secret invalidates every outstanding link. The order
 * id alone is never enough to read an order.
 *
 * Format: `<order_id>.<expiry_epoch_seconds>.<base64url_hmac>`
 */
const TTL_SECONDS = 60 * 60 * 24 * 30 // 30 days

function tokenSecret(): string {
  const value = process.env.ORDER_TOKEN_SECRET
  if (!value || value.length < 32) {
    // Fail closed: a short/absent secret would make every token forgeable.
    throw new Error('ORDER_TOKEN_SECRET must be at least 32 characters')
  }
  return value
}

function sign(payload: string): string {
  return createHmac('sha256', tokenSecret()).update(payload).digest('base64url')
}

export function createOrderToken(orderId: string, nowMs: number = Date.now()): string {
  if (!/^order_[A-Za-z0-9]{10,}$/.test(orderId)) {
    throw new Error('createOrderToken received an invalid order id')
  }
  const expiry = Math.floor(nowMs / 1000) + TTL_SECONDS
  const payload = `${orderId}.${expiry}`
  return `${payload}.${sign(payload)}`
}

export function verifyOrderToken(
  token: string,
  orderId: string,
  nowMs: number = Date.now(),
): boolean {
  const parts = token.split('.')
  if (parts.length !== 3) return false

  const [tokenOrderId, expiryRaw, signature] = parts
  if (tokenOrderId !== orderId) return false

  const expiry = Number(expiryRaw)
  if (!Number.isSafeInteger(expiry) || expiry * 1000 < nowMs) return false

  const expected = sign(`${tokenOrderId}.${expiryRaw}`)
  const provided = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  return (
    provided.length === expectedBuffer.length &&
    timingSafeEqual(provided, expectedBuffer)
  )
}
