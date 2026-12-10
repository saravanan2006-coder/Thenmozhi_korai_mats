/**
 * Shipping and cash-on-delivery rules.
 *
 * The server is the only place these run for a real order. The client may call
 * them to preview a fee, but the amount charged is recomputed server-side from
 * the database zone row — a browser can lie about a subtotal, a zone or a fee.
 */
import { assertPaise } from './money'

export interface ShippingZone {
  code: string
  name: string
  feePaise: number
  /** null = no free-shipping threshold for this zone. */
  freeShippingThresholdPaise: number | null
  etaMinDays: number
  etaMaxDays: number
  codAvailable: boolean
  isActive: boolean
}

export interface ShippingQuote {
  serviceable: boolean
  zoneCode: string | null
  /** 0 when not serviceable; callers must check `serviceable` first. */
  feePaise: number
  etaMinDays: number | null
  etaMaxDays: number | null
  codAvailable: boolean
  /** Human explanation for the cart, never invented server-side. */
  reason: 'ok' | 'unserviceable' | 'zone_inactive' | 'below_cod_minimum'
}

/**
 * Pick the fee for a subtotal. Free shipping applies at or above the threshold,
 * using `>=` so the advertised threshold is inclusive (no off-by-one complaint).
 */
export function quoteShipping(
  zone: ShippingZone,
  subtotalPaise: number,
  options: { paymentMethod?: 'prepaid' | 'cod' } = {},
): ShippingQuote {
  assertPaise(subtotalPaise, 'subtotal')
  const { paymentMethod = 'prepaid' } = options

  if (!zone.isActive) {
    return {
      serviceable: false,
      zoneCode: zone.code,
      feePaise: 0,
      etaMinDays: null,
      etaMaxDays: null,
      codAvailable: false,
      reason: 'zone_inactive',
    }
  }

  const qualifiesForFree =
    zone.freeShippingThresholdPaise !== null && subtotalPaise >= zone.freeShippingThresholdPaise
  const feePaise = qualifiesForFree ? 0 : assertPaise(zone.feePaise, 'zone fee')

  const codAvailable = zone.codAvailable && paymentMethod === 'cod'
  if (paymentMethod === 'cod' && !zone.codAvailable) {
    return {
      serviceable: true,
      zoneCode: zone.code,
      feePaise,
      etaMinDays: zone.etaMinDays,
      etaMaxDays: zone.etaMaxDays,
      codAvailable: false,
      reason: 'below_cod_minimum',
    }
  }

  return {
    serviceable: true,
    zoneCode: zone.code,
    feePaise,
    etaMinDays: zone.etaMinDays,
    etaMaxDays: zone.etaMaxDays,
    codAvailable,
    reason: 'ok',
  }
}

/** COD is allowed only when the zone offers it and the total is under the cap. */
export function isCodAllowed(input: {
  zone: Pick<ShippingZone, 'codAvailable' | 'isActive'>
  totalPaise: number
  codMaxPaise: number
}): boolean {
  const { zone, totalPaise, codMaxPaise } = input
  assertPaise(totalPaise, 'total')
  assertPaise(codMaxPaise, 'cod max')
  return zone.isActive && zone.codAvailable && totalPaise <= codMaxPaise
}

/**
 * Convert a date to an ETA window for display. Days are working days, so the
 * UI must label them as such; this helper does not skip weekends (the courier
 * does that), it only produces the range an admin configured.
 */
export function etaWindow(
  quote: Pick<ShippingQuote, 'etaMinDays' | 'etaMaxDays'>,
): { min: number; max: number } | null {
  if (quote.etaMinDays === null || quote.etaMaxDays === null) return null
  return { min: quote.etaMinDays, max: quote.etaMaxDays }
}
