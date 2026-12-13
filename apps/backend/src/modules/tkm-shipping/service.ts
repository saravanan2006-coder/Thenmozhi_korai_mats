import {
  AbstractFulfillmentProviderService,
  ContainerRegistrationKeys,
  MedusaError,
} from '@medusajs/framework/utils'
import type {
  CalculateShippingOptionPriceDTO,
  CalculatedShippingOptionPrice,
  ValidateFulfillmentDataContext,
} from '@medusajs/framework/types'

/**
 * Zone-based shipping for THENMOZHI KORAI MATS.
 *
 * The admin owns `shipping_zone` and `pincode_serviceability` (see
 * database/schema.sql). This provider is the single bridge between those rows
 * and a Medusa cart: it looks up the pincode's zone, rejects an unserviceable
 * pincode, and returns the zone's fee (or 0 when the free-shipping threshold is
 * met). The browser never sends a fee and cannot influence this number.
 *
 * Why a calculated shipping option instead of a flat ₹0 option: a flat price
 * would have to be copied into Medusa and would drift from the zone table the
 * moment the owner changed a fee. Here the database is the only source of truth.
 */

interface ZoneRow {
  code: string
  name: string
  fee_paise: string | number
  free_shipping_threshold_paise: string | number | null
  eta_min_days: number
  eta_max_days: number
  cod_available: boolean
  is_active: boolean
  pincode_cod_available: boolean | null
  serviceable: boolean
}

/**
 * The fee rule here must match packages/shared/src/shipping.ts, which is used
 * by the storefront for the pre-checkout preview. The backend is authoritative:
 * it never accepts a fee from the browser. The shared package is ESM-only and
 * the Medusa backend is CommonJS, so this tiny rule is kept here deliberately
 * instead of importing it and fighting the module system.
 */
function feeForSubtotal(row: ZoneRow, subtotalPaise: number): number {
  const threshold =
    row.free_shipping_threshold_paise === null
      ? null
      : asNumber(row.free_shipping_threshold_paise, 'free-shipping threshold')
  if (threshold !== null && subtotalPaise >= threshold) return 0
  return asNumber(row.fee_paise, 'fee')
}

/** Minimal shape of the knex connection Medusa registers in the container. */
interface QueryBuilder {
  join(column: string, left: string, right: string): QueryBuilder
  where(column: string, value: unknown): QueryBuilder
  first(...columns: string[]): Promise<Record<string, unknown> | undefined>
}
type Db = (table: string) => QueryBuilder

function asNumber(value: unknown, label: string): number {
  const parsed =
    typeof value === 'string' ? (value.trim() === '' ? Number.NaN : Number(value)) : value
  if (typeof parsed !== 'number' || !Number.isSafeInteger(parsed) || parsed < 0) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Shipping zone ${label} is not a valid paise amount`,
    )
  }
  return parsed
}

/**
 * Medusa gives amounts as a number, a numeric string, or a BigNumber-like
 * object. An unreadable amount must fail closed: returning 0 would make a
 * customer's delivery free by accident.
 */
function majorToPaise(value: unknown): number {
  let parsed: unknown = value
  if (typeof value === 'string') parsed = value.trim() === '' ? Number.NaN : Number(value)
  else if (value && typeof value === 'object') {
    const record = value as { value?: unknown; numeric?: unknown }
    parsed = record.value ?? record.numeric ?? Number.NaN
  }
  if (typeof parsed !== 'number' || !Number.isFinite(parsed) || parsed < 0) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      'A cart line amount could not be read while calculating delivery',
    )
  }
  return Math.round(parsed * 100)
}

function pincodeFrom(context: { shipping_address?: { postal_code?: string | null } | null }): string | null {
  const raw = context.shipping_address?.postal_code
  if (typeof raw !== 'string') return null
  const pincode = raw.trim()
  return /^[1-9][0-9]{5}$/.test(pincode) ? pincode : null
}

export default class TkmShippingProviderService extends AbstractFulfillmentProviderService {
  static identifier = 'tkm-shipping'

  protected readonly logger_: { error: (...args: unknown[]) => void }
  protected readonly db_: Db | undefined

  constructor(cradle: Record<string, unknown>) {
    super()
    this.logger_ = (cradle.logger as { error: (...args: unknown[]) => void } | undefined) ?? console
    this.db_ = cradle[ContainerRegistrationKeys.PG_CONNECTION] as Db | undefined
  }

  async getFulfillmentOptions(): Promise<{ id: string }[]> {
    return [{ id: 'tkm-standard' }]
  }

  async validateOption(): Promise<boolean> {
    return true
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  private async lookup(pincode: string): Promise<ZoneRow> {
    if (!this.db_) {
      // This should only happen in a badly wired deployment. Fail closed: a
      // missing database must never turn into a free or invented shipping price.
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        'Shipping database connection is not available',
      )
    }

    const row = (await this.db_('pincode_serviceability as p')
      .join('shipping_zone as z', 'z.code', 'p.zone_code')
      .where('p.pincode', pincode)
      .first(
        'p.serviceable',
        'p.cod_available as pincode_cod_available',
        'z.code',
        'z.name',
        'z.fee_paise',
        'z.free_shipping_threshold_paise',
        'z.eta_min_days',
        'z.eta_max_days',
        'z.cod_available',
        'z.is_active',
      )) as ZoneRow | undefined

    if (!row || row.serviceable !== true) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        'We do not deliver to this pincode yet. Please choose another address.',
      )
    }
    return row
  }

  private zoneIsActive(row: ZoneRow): boolean {
    return row.is_active === true
  }

  private codAvailable(row: ZoneRow): boolean {
    // A pincode row may override the zone's COD flag. null means inherit.
    return row.pincode_cod_available === null
      ? row.cod_available === true
      : row.pincode_cod_available === true
  }

  async validateFulfillmentData(
    _optionData: Record<string, unknown>,
    _data: Record<string, unknown>,
    context: ValidateFulfillmentDataContext,
  ): Promise<Record<string, unknown>> {
    const pincode = pincodeFrom(context)
    if (!pincode) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        'Enter a delivery pincode before choosing delivery.',
      )
    }
    const row = await this.lookup(pincode)
    if (!this.zoneIsActive(row)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        'Delivery to this pincode is temporarily unavailable.',
      )
    }
    // Stored on the shipping method and copied to the order. Useful for the
    // packing slip and the admin queue; never trusted for the price.
    return {
      pincode,
      zone_code: row.code,
      zone_name: row.name,
      eta_min_days: Number(row.eta_min_days),
      eta_max_days: Number(row.eta_max_days),
      cod_available: this.codAvailable(row),
    }
  }

  async calculatePrice(
    _optionData: Record<string, unknown>,
    _data: Record<string, unknown>,
    context: CalculateShippingOptionPriceDTO['context'],
  ): Promise<CalculatedShippingOptionPrice> {
    const pincode = pincodeFrom(context)
    if (!pincode) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        'Enter a delivery pincode before choosing delivery.',
      )
    }
    const row = await this.lookup(pincode)
    if (!this.zoneIsActive(row)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        'Delivery to this pincode is temporarily unavailable.',
      )
    }

    // Use the merchandise subtotal after line discounts, not the cart total
    // (which may already include a shipping method from a previous attempt).
    const subtotalPaise = (context.items ?? []).reduce((total, item) => {
      const lineSubtotal = majorToPaise(item.item_subtotal ?? item.subtotal)
      const lineDiscount = majorToPaise(item.discount_total)
      return total + Math.max(0, lineSubtotal - lineDiscount)
    }, 0)

    return {
      calculated_amount: feeForSubtotal(row, subtotalPaise) / 100,
      // Our tax region is 0%. Marking the price tax-inclusive keeps Medusa from
      // adding an invented tax line on top of the zone fee.
      is_calculated_price_tax_inclusive: true,
    }
  }

  async createFulfillment(): Promise<{ data: Record<string, unknown>; labels: [] }> {
    return { data: {}, labels: [] }
  }

  async cancelFulfillment(): Promise<Record<string, unknown>> {
    return {}
  }

  async createReturnFulfillment(): Promise<{ data: Record<string, unknown>; labels: [] }> {
    return { data: {}, labels: [] }
  }
}
