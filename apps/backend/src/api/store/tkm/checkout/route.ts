import { createHash } from 'node:crypto'
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils'
import {
  addShippingMethodToCartWorkflow,
  completeCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  updateCartWorkflow,
} from '@medusajs/medusa/core-flows'
import { loadCart } from '../../../../lib/tkm/cart'
import {
  asInteger,
  codAvailableForZone,
  findPincodeZone,
  readSetting,
  writeAudit,
  type Db,
} from '../../../../lib/tkm/db'
import { majorToPaise } from '../../../../lib/tkm/pricing'
import { checkoutSchema, firstIssue, type Address } from '../../../../lib/tkm/schemas'
import { createOrderToken } from '../../../../lib/tkm/token'
import { verifyTurnstile } from '../../../../lib/tkm/turnstile'

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000
const SHIPPING_PROVIDER_ID = 'tkm-shipping_tkm-shipping'

interface OrderRecord {
  id: string
  display_id?: number
  email?: string | null
  currency_code?: string
  subtotal?: number | string
  item_subtotal?: number | string
  shipping_total?: number | string
  discount_total?: number | string
  total?: number | string
  payment_status?: string
  metadata?: Record<string, unknown> | null
}

function hashRequest(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body)).digest('hex')
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/)
  const firstName = parts.shift() ?? fullName
  return { firstName, lastName: parts.join(' ') || '-' }
}

function addressPayload(address: Address, email?: string): Record<string, unknown> {
  const { firstName, lastName } = splitName(address.fullName)
  const address2 = [address.line2, address.landmark].filter(Boolean).join(', ')
  return {
    first_name: firstName,
    last_name: lastName,
    company: null,
    address_1: address.line1,
    address_2: address2 || null,
    city: address.city,
    province: address.state,
    postal_code: address.pincode,
    country_code: 'in',
    phone: address.phone,
    ...(email ? { email } : {}),
    metadata: { address_type: address.addressType },
  }
}

function paidAmount(total: unknown): number {
  // orderById reads through query.graph, which returns BigNumber instances.
  try {
    return majorToPaise(total ?? 0)
  } catch {
    return 0
  }
}

async function orderById(
  req: MedusaRequest,
  orderId: string,
): Promise<OrderRecord | null> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = (await query.graph({
    entity: 'order',
    fields: [
      'id',
      'display_id',
      'email',
      'currency_code',
      'subtotal',
      'item_subtotal',
      'shipping_total',
      'discount_total',
      'total',
      'payment_status',
      'metadata',
    ],
    filters: { id: orderId },
  })) as unknown as { data: OrderRecord[] }
  return data[0] ?? null
}

async function idempotencyBegin(
  db: Db,
  key: string,
  requestHash: string,
): Promise<
  | { kind: 'new' }
  | { kind: 'replay'; response: unknown }
  | { kind: 'conflict'; message: string }
> {
  const inserted = (await db('idempotency_key')
    .insert({
      key,
      endpoint: 'store/tkm/checkout',
      request_hash: requestHash,
      status: 'in_progress',
      expires_at: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
    })
    .onConflict('key')
    .ignore()
    .returning('key')) as unknown as { key: string }[]

  if (inserted.length > 0) return { kind: 'new' }

  const existing = (await db('idempotency_key')
    .select('request_hash', 'status', 'response_body')
    .where({ key })
    .first()) as
    | { request_hash: string; status: string; response_body: unknown }
    | undefined

  if (!existing) return { kind: 'new' }
  if (existing.request_hash !== requestHash) {
    return { kind: 'conflict', message: 'This idempotency key was used for a different checkout' }
  }
  if (existing.status === 'completed') {
    return { kind: 'replay', response: existing.response_body }
  }
  return { kind: 'conflict', message: 'This checkout is already being processed' }
}

/**
 * POST /store/tkm/checkout
 *
 * One server-side transaction-like flow that:
 *  1. verifies Turnstile,
 *  2. re-checks the pincode zone and the delivery fee,
 *  3. writes the address and adds the calculated shipping method,
 *  4. enforces the COD ceiling,
 *  5. creates a payment session and completes the cart.
 *
 * The browser never sends a price, a fee, or a paid state. A duplicate submit
 * with the same idempotency key returns the first result instead of creating a
 * second order.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const parsed = checkoutSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error) })
    return
  }
  const input = parsed.data
  const db = req.scope.resolve<Db>(ContainerRegistrationKeys.PG_CONNECTION)

  const requestHash = hashRequest({
    cartId: input.cartId,
    address: input.address,
    paymentMethod: input.paymentMethod,
  })
  const idempotency = await idempotencyBegin(db, input.idempotencyKey, requestHash)
  if (idempotency.kind === 'replay') {
    res.status(200).json(idempotency.response)
    return
  }
  if (idempotency.kind === 'conflict') {
    res.status(409).json({ error: idempotency.message })
    return
  }

  const finish = async (): Promise<void> => {
    await db('idempotency_key').where({ key: input.idempotencyKey }).del()
  }

  try {
    const verify = await verifyTurnstile(input.turnstileToken, req.ip)
    if (!verify.success) {
      await finish()
      res.status(403).json({ error: 'Please complete the verification and try again' })
      return
    }

    const cart = await loadCart(req.scope, input.cartId)
    if (!cart || cart.lines.length === 0) {
      await finish()
      res.status(422).json({ error: 'Your cart is empty' })
      return
    }

    const zone = await findPincodeZone(db, input.address.pincode)
    if (!zone || zone.serviceable !== true || zone.is_active !== true) {
      await finish()
      res.status(422).json({
        error: 'We do not deliver to this pincode yet. Please choose another address.',
      })
      return
    }

    // Turnstile passed. The remaining steps mutate the cart; from here an error
    // leaves the idempotency row removed so the customer can retry cleanly.
    const email = input.address.email
    const shippingAddress = addressPayload(input.address, email)

    await updateCartWorkflow(req.scope).run({
      input: {
        id: input.cartId,
        email: email ?? null,
        shipping_address: shippingAddress,
        billing_address: shippingAddress,
      },
    })

    const option = (await db('shipping_option')
      .select('id')
      .where({
        price_type: 'calculated',
        provider_id: SHIPPING_PROVIDER_ID,
        deleted_at: null,
      })
      .first()) as { id: string } | undefined
    if (!option) {
      await finish()
      res.status(500).json({ error: 'Delivery is not configured. Please contact the shop.' })
      return
    }

    await addShippingMethodToCartWorkflow(req.scope).run({
      input: { cart_id: input.cartId, options: [{ id: option.id }] },
    })

    const pricedCart = await loadCart(req.scope, input.cartId)
    if (!pricedCart) {
      await finish()
      res.status(409).json({ error: 'Your cart could not be reloaded. Please try again.' })
      return
    }

    const threshold = asInteger(zone.free_shipping_threshold_paise)
    const zoneFee = asInteger(zone.fee_paise) ?? 0
    const expectedShipping =
      threshold !== null && pricedCart.subtotalPaise >= threshold ? 0 : zoneFee
    if (pricedCart.shippingPaise !== expectedShipping) {
      await finish()
      await writeAudit(db, {
        actorType: 'system',
        action: 'checkout.shipping_mismatch',
        entityType: 'cart',
        entityId: input.cartId,
        requestId: req.headers['x-request-id'] as string | undefined,
        metadata: {
          expectedShipping,
          actualShipping: pricedCart.shippingPaise,
          zone: zone.code,
        },
      })
      res.status(409).json({
        error: 'The delivery fee changed. Please review your cart and try again.',
      })
      return
    }

    if (input.paymentMethod === 'cod') {
      if (!codAvailableForZone(zone)) {
        await finish()
        res.status(422).json({
          error: 'Cash on delivery is not available for this pincode. Please pay by UPI.',
        })
        return
      }
      const codMaxRaw = await readSetting(db, 'cod_max_paise')
      const codMax =
        typeof codMaxRaw === 'number' && Number.isSafeInteger(codMaxRaw) ? codMaxRaw : null
      if (codMax === null) {
        await finish()
        res.status(422).json({
          error: 'Cash on delivery is not available right now. Please pay by UPI.',
        })
        return
      }
      if (pricedCart.totalPaise > codMax) {
        await finish()
        res.status(422).json({
          error: `Cash on delivery is available for orders up to ₹${Math.floor(codMax / 100).toLocaleString('en-IN')}. Please pay by UPI for this order.`,
        })
        return
      }
    }

    // The system payment provider keeps the order unpaid until the owner checks
    // the bank statement. It never touches card data and needs no gateway key.
    const collection = await createPaymentCollectionForCartWorkflow(req.scope).run({
      input: { cart_id: input.cartId },
    })
    await createPaymentSessionsWorkflow(req.scope).run({
      input: {
        payment_collection_id: collection.result.id,
        provider_id: 'pp_system_default',
      },
    })

    const completion = await completeCartWorkflow(req.scope).run({
      input: { id: input.cartId },
    })
    const completedId = completion.result.id
    if (!completedId.startsWith('order_')) {
      await finish()
      res.status(409).json({
        error: 'The order could not be completed. Your cart is unchanged; please try again.',
      })
      return
    }

    const orderModule = req.scope.resolve(Modules.ORDER)
    await orderModule.updateOrders(completedId, {
      metadata: {
        tkm_payment_method: input.paymentMethod,
        tkm_checkout_at: new Date().toISOString(),
      },
    })

    const order = await orderById(req, completedId)
    if (!order) {
      await finish()
      res.status(500).json({ error: 'The order was created but could not be read back.' })
      return
    }

    const token = createOrderToken(completedId)
    const upiVpa = await readSetting(db, 'upi_vpa')
    const upiPayee = await readSetting(db, 'upi_payee_name')

    const response = {
      order: {
        id: order.id,
        displayId: order.display_id ?? null,
        token,
        subtotalPaise: paidAmount(order.item_subtotal ?? order.subtotal),
        shippingPaise: paidAmount(order.shipping_total),
        discountPaise: paidAmount(order.discount_total),
        totalPaise: paidAmount(order.total),
        paymentMethod: input.paymentMethod,
        paymentStatus: order.payment_status ?? 'awaiting',
        upi:
          input.paymentMethod === 'upi' && typeof upiVpa === 'string'
            ? {
                vpa: upiVpa,
                payeeName: typeof upiPayee === 'string' ? upiPayee : 'Thenmozhi Korai Mats',
                amountPaise: paidAmount(order.total),
              }
            : null,
      },
    }

    await db('idempotency_key').where({ key: input.idempotencyKey }).update({
      status: 'completed',
      response_status: 200,
      response_body: response,
    })

    await writeAudit(db, {
      actorType: 'customer',
      action: input.paymentMethod === 'cod' ? 'order.place.cod' : 'order.place.upi',
      entityType: 'order',
      entityId: completedId,
      requestId: req.headers['x-request-id'] as string | undefined,
      userAgent: req.headers['user-agent'] as string | undefined,
      metadata: {
        cartId: input.cartId,
        displayId: order.display_id ?? null,
        totalPaise: paidAmount(order.total),
        pincode: input.address.pincode,
        zone: zone.code,
      },
    })

    res.status(201).json(response)
  } catch (error) {
    // Do not leak internal messages; keep the idempotency row retryable.
    await finish()
    console.error('Checkout failed', error)
    res.status(500).json({
      error: 'The order could not be completed. Nothing has been charged. Please try again.',
    })
  }
}
