/**
 * Money. Every amount in this codebase is an integer number of paise.
 *
 * Why paise and not rupees-as-float: 0.1 + 0.2 !== 0.3. A one-paise drift is a
 * reconciliation bug and, in the invoice CHECK constraint, a failed insert.
 * The database stores BIGINT; this module is the only place that formats.
 */

/** Largest amount we accept: ₹10,00,00,000 (ten crore), still exact in JS. */
export const MAX_PAISE = 100_000_000_00

export function assertPaise(value: number, label = 'amount'): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be an integer number of paise, got ${value}`)
  }
  if (value < 0) {
    throw new Error(`${label} must not be negative, got ${value}`)
  }
  if (value > MAX_PAISE) {
    throw new Error(`${label} is implausibly large: ${value}`)
  }
  return value
}

/** Add amounts without ever leaving integer territory. */
export function sumPaise(...amounts: number[]): number {
  return amounts.reduce((total, amount) => total + assertPaise(amount), 0)
}

/** Multiply a paise amount by an integer quantity. */
export function multiplyPaise(amount: number, quantity: number): number {
  assertPaise(amount)
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new Error(`quantity must be a non-negative integer, got ${quantity}`)
  }
  return assertPaise(amount * quantity)
}

/**
 * Round an exact paise amount to whole rupees. Used for computed custom-size
 * prices only: we never round a price the admin typed in.
 */
export function roundToRupee(paise: number): number {
  assertPaise(paise)
  const rupees = Math.round(paise / 100)
  return rupees * 100
}

/**
 * Format paise for display: `₹1,499` or `₹1,499.50`.
 *
 * Shows paise only when they are non-zero, which is how Indian retail prices
 * are written. Uses the en-IN grouping (1,00,000), not the western one.
 */
export function formatINR(paise: number, options: { withSymbol?: boolean } = {}): string {
  assertPaise(paise)
  const { withSymbol = true } = options
  const rupees = Math.floor(paise / 100)
  const fraction = paise % 100
  const hasPaise = fraction !== 0

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(hasPaise ? rupees + fraction / 100 : rupees)

  return withSymbol ? `₹${formatted}` : formatted
}

/**
 * Parse a price typed by an admin ("1,499", "1499.50", "₹1499") into paise.
 * Rejects more than two decimal places instead of silently rounding money.
 */
export function parseRupeesToPaise(input: string): number {
  const cleaned = input.replace(/[₹,\s]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`not a valid rupee amount: "${input}"`)
  }
  const [whole = '0', decimal = ''] = cleaned.split('.')
  const paise = Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
  return assertPaise(paise)
}

/**
 * A discount may never exceed the price it is applied to, and may never turn a
 * total negative. No fake "was ₹X" prices: the caller passes real amounts.
 */
export function applyDiscount(pricePaise: number, discountPaise: number): number {
  assertPaise(pricePaise, 'price')
  assertPaise(discountPaise, 'discount')
  if (discountPaise > pricePaise) {
    throw new Error('discount cannot exceed the price')
  }
  return pricePaise - discountPaise
}
