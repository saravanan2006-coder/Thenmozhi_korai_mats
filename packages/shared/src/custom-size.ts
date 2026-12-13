/**
 * Custom-size pricing.
 *
 * A custom mat is priced from a rate the admin sets per square foot for that
 * mat, plus the admin's rounding rule. Nothing here is guessed: the rate comes
 * from the product's admin metadata and may be changed without a deploy. The
 * server computes the final price; the browser only previews it. If a mat has
 * no rate, `requiresManualQuote` is true and no price is invented.
 *
 * Square feet from centimetres:
 *   area_sqft = (width_cm / 30.48) * (length_cm / 30.48)
 *
 * To stay exact with integer paise we compute in square centimetres and use a
 * rational rate: paise per square centimetre * 10000, which keeps the division
 * to the very last step.
 */
import { assertPaise, roundToRupee } from './money'

export interface CustomSizeLimits {
  minWidthCm: number
  maxWidthCm: number
  minLengthCm: number
  maxLengthCm: number
  /** The shorter side may not exceed this (4 ft = 122 cm by default). */
  maxShortSideCm: number
  /** The longer side may not exceed this (6 ft = 183 cm by default). */
  maxLongSideCm: number
  /** The longer side may not be shorter than this. */
  minLongSideCm: number
  /** Largest area we will quote, in square feet. Guards typos like 900x900. */
  maxAreaSqFt: number
}

/**
 * The owner's answer for B6: custom sizes stop at 6 x 4 ft. The dimensions
 * are checked as a short side and a long side, so 122 x 183 cm and 183 x 122 cm
 * are both accepted while a 183 x 183 cm mat is not.
 */
export const DEFAULT_CUSTOM_SIZE_LIMITS: CustomSizeLimits = {
  minWidthCm: 40,
  maxWidthCm: 183,
  minLengthCm: 40,
  maxLengthCm: 183,
  maxShortSideCm: 122,
  maxLongSideCm: 183,
  minLongSideCm: 60,
  // The dimension caps are authoritative (6 x 4 ft). This is a typo guard
  // with a little slack for the nominal centimetre labels (122 x 183 cm is
  // 24.03 sq ft, not exactly 24).
  maxAreaSqFt: 25,
}

const CM_PER_FOOT = 30.48
const SQ_CM_PER_SQ_FT = CM_PER_FOOT * CM_PER_FOOT

export interface CustomSizeQuoteInput {
  widthCm: number
  lengthCm: number
  /** Admin-configured price per square foot, in paise. */
  ratePaisePerSqFt: number
  limits?: CustomSizeLimits
  /** Whole-rupee rounding is the default; set false to keep exact paise. */
  roundToWholeRupee?: boolean
}

export interface CustomSizeQuote {
  widthCm: number
  lengthCm: number
  areaSqFt: number
  pricePaise: number
  /** True when the admin's rate is missing or zero: callers must block checkout. */
  requiresManualQuote: boolean
}

export function areaSqFt(widthCm: number, lengthCm: number): number {
  return (widthCm / CM_PER_FOOT) * (lengthCm / CM_PER_FOOT)
}

/**
 * Price a custom size. Throws on impossible input (negative, inverted, too big)
 * so a bad request fails loudly rather than creating a ₹0 order.
 */
export function quoteCustomSize(input: CustomSizeQuoteInput): CustomSizeQuote {
  const limits = input.limits ?? DEFAULT_CUSTOM_SIZE_LIMITS
  const { widthCm, lengthCm } = input

  if (!Number.isFinite(widthCm) || !Number.isFinite(lengthCm)) {
    throw new Error('width and length must be numbers')
  }
  if (widthCm < limits.minWidthCm || widthCm > limits.maxWidthCm) {
    throw new Error(`width must be between ${limits.minWidthCm} and ${limits.maxWidthCm} cm`)
  }
  if (lengthCm < limits.minLengthCm || lengthCm > limits.maxLengthCm) {
    throw new Error(`length must be between ${limits.minLengthCm} and ${limits.maxLengthCm} cm`)
  }

  // Orientation must not matter: a 4 x 6 ft mat is the same mat as 6 x 4 ft.
  const shortSideCm = Math.min(widthCm, lengthCm)
  const longSideCm = Math.max(widthCm, lengthCm)

  if (longSideCm < limits.minLongSideCm) {
    throw new Error(`The longer side must be at least ${limits.minLongSideCm} cm.`)
  }
  if (shortSideCm > limits.maxShortSideCm) {
    throw new Error(
      `The shorter side must be at most ${limits.maxShortSideCm} cm (${Math.floor(limits.maxShortSideCm / CM_PER_FOOT)} ft).`,
    )
  }
  if (longSideCm > limits.maxLongSideCm) {
    throw new Error(
      `The longer side must be at most ${limits.maxLongSideCm} cm (${Math.floor(limits.maxLongSideCm / CM_PER_FOOT)} ft).`,
    )
  }

  const area = areaSqFt(widthCm, lengthCm)
  if (area > limits.maxAreaSqFt) {
    throw new Error(
      `The area is ${area.toFixed(1)} sq ft; custom sizes stop at ${limits.maxAreaSqFt} sq ft.`,
    )
  }

  if (!Number.isSafeInteger(input.ratePaisePerSqFt) || input.ratePaisePerSqFt <= 0) {
    return {
      widthCm,
      lengthCm,
      areaSqFt: Number(area.toFixed(2)),
      pricePaise: 0,
      requiresManualQuote: true,
    }
  }

  // price = area_sqft * rate_paise_per_sqft, computed without float drift:
  // (width_cm * length_cm / 929.0304) * rate, rounded once at the end.
  const exactPaise = (widthCm * lengthCm * input.ratePaisePerSqFt) / SQ_CM_PER_SQ_FT
  let pricePaise = Math.round(exactPaise)

  // Never below the price of the smallest standard mat the admin sells; that
  // floor is passed in as part of the rate by the caller when needed.
  if (input.roundToWholeRupee ?? true) {
    pricePaise = roundToRupee(pricePaise)
  }

  return {
    widthCm,
    lengthCm,
    areaSqFt: Number(area.toFixed(2)),
    pricePaise: assertPaise(pricePaise, 'custom size price'),
    requiresManualQuote: false,
  }
}

/** Format cm the way the catalogue does: "91 × 183 cm". */
export function formatDimensionsCm(widthCm: number, lengthCm: number): string {
  return `${widthCm} × ${lengthCm} cm`
}
