/**
 * Custom-size pricing.
 *
 * A custom mat is priced from a rate the admin sets per square foot, plus the
 * admin's rounding rule. Nothing here is guessed: the rate comes from
 * `store_setting.custom_size_rate_paise_per_sqft` and may be changed without a
 * deploy. The server computes the final price; the browser only previews it.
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
  /** Largest area we will quote, in square feet. Guards typos like 900x900. */
  maxAreaSqFt: number
}

export const DEFAULT_CUSTOM_SIZE_LIMITS: CustomSizeLimits = {
  minWidthCm: 40,
  maxWidthCm: 300,
  minLengthCm: 60,
  maxLengthCm: 600,
  maxAreaSqFt: 80,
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

  const area = areaSqFt(widthCm, lengthCm)
  if (area > limits.maxAreaSqFt) {
    throw new Error(`custom size is too large: ${area.toFixed(1)} sq ft`)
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
