import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { loadCart } from '../../../../lib/tkm/cart'
import { asInteger, codAvailableForZone, findPincodeZone, readSetting, type Db } from '../../../../lib/tkm/db'
import { firstIssue, deliveryQuoteSchema } from '../../../../lib/tkm/schemas'

/**
 * POST /store/tkm/delivery-quote
 *
 * A preview of the delivery fee for the cart's current merchandise. The cart id
 * is used so the subtotal is read from the server; a browser-sent subtotal is
 * ignored. The same rule runs again inside the shipping provider at checkout,
 * which is the amount actually charged.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const parsed = deliveryQuoteSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error) })
    return
  }

  const cart = await loadCart(req.scope, parsed.data.cartId)
  if (!cart) {
    res.status(404).json({ error: 'Cart not found' })
    return
  }

  const db = req.scope.resolve<Db>(ContainerRegistrationKeys.PG_CONNECTION)
  const zone = await findPincodeZone(db, parsed.data.pincode)
  if (!zone || zone.serviceable !== true) {
    res.json({
      serviceable: false,
      reason: 'unserviceable',
      message: 'We do not deliver to this pincode yet. Please choose another address.',
    })
    return
  }
  if (zone.is_active !== true) {
    res.json({
      serviceable: false,
      reason: 'zone_inactive',
      message: 'Delivery to this pincode is temporarily unavailable.',
    })
    return
  }

  const feePaise = asInteger(zone.fee_paise)
  const threshold = asInteger(zone.free_shipping_threshold_paise)
  if (feePaise === null) {
    res.status(500).json({ error: 'This delivery zone has no fee configured' })
    return
  }

  const subtotalPaise = cart.subtotalPaise
  const qualifiesForFree = threshold !== null && subtotalPaise >= threshold
  const shippingPaise = qualifiesForFree ? 0 : feePaise

  const codMaxRaw = await readSetting(db, 'cod_max_paise')
  const codMaxPaise =
    typeof codMaxRaw === 'number' && Number.isSafeInteger(codMaxRaw) && codMaxRaw > 0
      ? codMaxRaw
      : null

  res.setHeader('Cache-Control', 'no-store')
  res.json({
    serviceable: true,
    reason: 'ok',
    zoneCode: zone.code,
    zoneName: zone.name,
    feePaise,
    freeShippingThresholdPaise: threshold,
    qualifiesForFree,
    shippingPaise,
    subtotalPaise,
    totalWithShippingPaise: subtotalPaise - cart.discountPaise + shippingPaise,
    etaMinDays: zone.eta_min_days,
    etaMaxDays: zone.eta_max_days,
    codAvailable: codAvailableForZone(zone),
    codMaxPaise,
  })
}
