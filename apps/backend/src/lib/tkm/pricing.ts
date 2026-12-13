/**
 * Money and pricing helpers for the backend.
 *
 * The canonical rules live in packages/shared (money.ts, custom-size.ts) and
 * are unit-tested there. The Medusa backend compiles to CommonJS while the
 * shared package is ESM-only, so this file restates the small amount of maths
 * the server needs. If you change a rule, change it in BOTH places and run
 * `pnpm --filter @tkm/shared test`.
 *
 * Everything is integer paise. Medusa price amounts are major units (1299 =
 * ₹1,299), so conversion happens once, at this boundary.
 */

export const CM_PER_FOOT = 30.48
export const SQ_CM_PER_SQ_FT = CM_PER_FOOT * CM_PER_FOOT

/**
 * Medusa returns money from query.graph as a BigNumber instance, not a plain
 * number: `JSON.stringify` makes it look numeric, but `typeof` is "object".
 * Read the value out without depending on a specific BigNumber release.
 */
function parseAmountText(text: string): number {
  // Number('') and Number('   ') are 0. An empty amount is not a free item; it
  // is bad data, and treating it as zero would silently undercharge a customer.
  const trimmed = text.trim()
  return trimmed === '' ? Number.NaN : Number(trimmed)
}

function toFiniteAmount(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string') return parseAmountText(value)
  if (value && typeof value === 'object') {
    const record = value as { value?: unknown; numeric?: unknown }
    if (typeof record.value === 'number') return record.value
    if (typeof record.value === 'string') return parseAmountText(record.value)
    if (typeof record.numeric === 'number') return record.numeric
    if (typeof record.numeric === 'string') return parseAmountText(record.numeric)
    const fromString = parseAmountText(String(value))
    if (Number.isFinite(fromString)) return fromString
  }
  return Number.NaN
}

export function majorToPaise(value: unknown): number {
  const amount = toFiniteAmount(value)
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Expected a finite non-negative amount from the commerce service')
  }
  const paise = Math.round(amount * 100)
  if (!Number.isSafeInteger(paise)) throw new Error('Amount is too large')
  return paise
}

export function paiseToMajor(paise: number): number {
  if (!Number.isSafeInteger(paise) || paise < 0) {
    throw new Error('Expected an integer number of paise')
  }
  return paise / 100
}

export function roundToRupee(paise: number): number {
  if (!Number.isSafeInteger(paise) || paise < 0) {
    throw new Error('Expected an integer number of paise')
  }
  return Math.round(paise / 100) * 100
}

export interface CustomSizeLimits {
  minWidthCm: number
  maxWidthCm: number
  minLengthCm: number
  maxLengthCm: number
  maxShortSideCm: number
  maxLongSideCm: number
  minLongSideCm: number
  maxAreaSqFt: number
}

/** Same defaults as packages/shared/src/custom-size.ts (B6: 6 x 4 ft). */
export const DEFAULT_CUSTOM_SIZE_LIMITS: CustomSizeLimits = {
  minWidthCm: 40,
  maxWidthCm: 183,
  minLengthCm: 40,
  maxLengthCm: 183,
  maxShortSideCm: 122,
  maxLongSideCm: 183,
  minLongSideCm: 60,
  maxAreaSqFt: 25,
}

export function areaSqFt(widthCm: number, lengthCm: number): number {
  return (widthCm / CM_PER_FOOT) * (lengthCm / CM_PER_FOOT)
}

export interface CustomSizeQuote {
  widthCm: number
  lengthCm: number
  areaSqFt: number
  pricePaise: number
  requiresManualQuote: boolean
}

/**
 * Price a custom mat from its admin rate. Throws on an impossible size so a bad
 * request can never become a ₹0 or negative line item. When the mat has no
 * rate, `requiresManualQuote` is true and the caller must refuse to order.
 */
export function quoteCustomSize(input: {
  widthCm: number
  lengthCm: number
  ratePaisePerSqFt: number | null
  limits?: CustomSizeLimits
}): CustomSizeQuote {
  const limits = input.limits ?? DEFAULT_CUSTOM_SIZE_LIMITS
  const { widthCm, lengthCm } = input

  if (!Number.isFinite(widthCm) || !Number.isFinite(lengthCm)) {
    throw new Error('Width and length must be numbers')
  }
  if (!Number.isInteger(widthCm) || !Number.isInteger(lengthCm)) {
    throw new Error('Width and length must be whole centimetres')
  }
  if (widthCm < limits.minWidthCm || widthCm > limits.maxWidthCm) {
    throw new Error(`Width must be between ${limits.minWidthCm} and ${limits.maxWidthCm} cm`)
  }
  if (lengthCm < limits.minLengthCm || lengthCm > limits.maxLengthCm) {
    throw new Error(`Length must be between ${limits.minLengthCm} and ${limits.maxLengthCm} cm`)
  }

  const shortSideCm = Math.min(widthCm, lengthCm)
  const longSideCm = Math.max(widthCm, lengthCm)
  if (longSideCm < limits.minLongSideCm) {
    throw new Error(`The longer side must be at least ${limits.minLongSideCm} cm`)
  }
  if (shortSideCm > limits.maxShortSideCm) {
    throw new Error(
      `The shorter side must be at most ${limits.maxShortSideCm} cm (4 ft)`,
    )
  }
  if (longSideCm > limits.maxLongSideCm) {
    throw new Error(`The longer side must be at most ${limits.maxLongSideCm} cm (6 ft)`)
  }

  const area = areaSqFt(widthCm, lengthCm)
  if (area > limits.maxAreaSqFt) {
    throw new Error(
      `The area is ${area.toFixed(1)} sq ft; custom sizes stop at ${limits.maxAreaSqFt} sq ft`,
    )
  }

  if (
    input.ratePaisePerSqFt === null ||
    !Number.isSafeInteger(input.ratePaisePerSqFt) ||
    input.ratePaisePerSqFt <= 0
  ) {
    return {
      widthCm,
      lengthCm,
      areaSqFt: Number(area.toFixed(2)),
      pricePaise: 0,
      requiresManualQuote: true,
    }
  }

  // Compute in square centimetres and round once, so no float drift can turn
  // ₹1,499 into ₹1,498.99.
  const exactPaise = (widthCm * lengthCm * input.ratePaisePerSqFt) / SQ_CM_PER_SQ_FT
  const pricePaise = roundToRupee(Math.round(exactPaise))

  return {
    widthCm,
    lengthCm,
    areaSqFt: Number(area.toFixed(2)),
    pricePaise,
    requiresManualQuote: false,
  }
}
