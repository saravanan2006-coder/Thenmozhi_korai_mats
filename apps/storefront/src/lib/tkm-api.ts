import 'server-only'
import { MedusaError, medusaFetch, type MedusaRequestOptions } from './medusa'

/**
 * Server-side client for the shop's own checkout endpoints.
 *
 * These endpoints live in the Medusa backend under `/store/tkm/...`. The browser
 * never calls them: Server Actions do, so the publishable key, the cart cookie
 * and every amount stay on the server.
 *
 * Shapes are declared here rather than imported from the backend, because the
 * backend is a separate build. A mismatch shows up as a friendly error instead
 * of a page that reads `undefined`.
 */

export interface ApiCartLine {
  id: string
  title: string
  subtitle: string | null
  thumbnail: string | null
  quantity: number
  unitPricePaise: number
  lineTotalPaise: number
  variantId: string | null
  productId: string | null
  customSize: { widthCm: number; lengthCm: number } | null
}

export interface ApiCart {
  id: string
  email: string | null
  currencyCode: string
  lines: ApiCartLine[]
  itemCount: number
  subtotalPaise: number
  shippingPaise: number
  discountPaise: number
  totalPaise: number
  shippingAddress: Record<string, unknown> | null
  paymentCollectionId: string | null
}

export interface ApiDeliveryQuote {
  serviceable: boolean
  reason: string
  message?: string
  zoneCode?: string
  zoneName?: string
  feePaise?: number
  freeShippingThresholdPaise?: number | null
  qualifiesForFree?: boolean
  shippingPaise?: number
  subtotalPaise?: number
  totalWithShippingPaise?: number
  etaMinDays?: number
  etaMaxDays?: number
  codAvailable?: boolean
  codMaxPaise?: number | null
}

export interface ApiCheckoutOrder {
  id: string
  displayId: number | null
  token: string
  subtotalPaise: number
  shippingPaise: number
  discountPaise: number
  totalPaise: number
  paymentMethod: 'upi' | 'cod'
  paymentStatus: string
  upi: { vpa: string; payeeName: string; amountPaise: number } | null
}

export interface ApiOrderLine {
  id: string
  title: string
  subtitle: string | null
  thumbnail: string | null
  quantity: number
  unitPricePaise: number
  lineTotalPaise: number
  customSize: { widthCm: number; lengthCm: number } | null
}

export interface ApiOrder {
  id: string
  displayId: number | null
  status: string
  paymentStatus: string
  fulfillmentStatus: string
  createdAt: string | null
  currencyCode: string
  email: string | null
  lines: ApiOrderLine[]
  subtotalPaise: number
  shippingPaise: number
  discountPaise: number
  totalPaise: number
  shippingAddress: Record<string, unknown> | null
  shippingMethod: { name: string; amountPaise: number; data: Record<string, unknown> } | null
  paymentMethod: 'upi' | 'cod' | null
}

export interface ApiOrderView {
  order: ApiOrder
  upi: {
    vpa: string | null
    payeeName: string
    amountPaise: number
    status: 'not_submitted' | 'awaiting_verification' | 'verified' | 'rejected'
    utr: string | null
    rejectionReason: string | null
  } | null
}

export interface CheckoutAddress {
  fullName: string
  phone: string
  email?: string
  line1: string
  line2?: string
  landmark?: string
  city: string
  state: string
  pincode: string
  addressType: 'home' | 'work'
}

function jsonBody(value: unknown): MedusaRequestOptions {
  return {
    method: 'POST',
    body: JSON.stringify(value),
    headers: { 'content-type': 'application/json' },
  }
}

export async function createCart(): Promise<ApiCart> {
  const data = await medusaFetch<{ cart: ApiCart }>('/store/tkm/carts', {
    method: 'POST',
    body: JSON.stringify({}),
    headers: { 'content-type': 'application/json' },
  })
  return data.cart
}

export async function getCart(id: string): Promise<ApiCart | null> {
  if (!/^cart_[A-Za-z0-9]{10,}$/.test(id)) return null
  try {
    const data = await medusaFetch<{ cart: ApiCart }>(
      `/store/tkm/carts/${encodeURIComponent(id)}`,
    )
    return data.cart
  } catch (error) {
    if (error instanceof MedusaError && error.status === 404) return null
    throw error
  }
}

export async function addCatalogueLine(input: {
  cartId: string
  variantId: string
  quantity: number
}): Promise<ApiCart> {
  const data = await medusaFetch<{ cart: ApiCart }>(
    `/store/tkm/carts/${encodeURIComponent(input.cartId)}/lines`,
    jsonBody({ variantId: input.variantId, quantity: input.quantity }),
  )
  return data.cart
}

export async function addCustomLine(input: {
  cartId: string
  productId: string
  widthCm: number
  lengthCm: number
  quantity: number
}): Promise<ApiCart> {
  const data = await medusaFetch<{ cart: ApiCart }>(
    `/store/tkm/carts/${encodeURIComponent(input.cartId)}/lines`,
    jsonBody({
      productId: input.productId,
      widthCm: input.widthCm,
      lengthCm: input.lengthCm,
      quantity: input.quantity,
    }),
  )
  return data.cart
}

export async function updateLine(input: {
  cartId: string
  lineId: string
  quantity: number
}): Promise<ApiCart> {
  const data = await medusaFetch<{ cart: ApiCart }>(
    `/store/tkm/carts/${encodeURIComponent(input.cartId)}/lines/${encodeURIComponent(input.lineId)}`,
    { ...jsonBody({ quantity: input.quantity }), method: 'PATCH' },
  )
  return data.cart
}

export async function removeLine(input: {
  cartId: string
  lineId: string
}): Promise<ApiCart> {
  const data = await medusaFetch<{ cart: ApiCart }>(
    `/store/tkm/carts/${encodeURIComponent(input.cartId)}/lines/${encodeURIComponent(input.lineId)}`,
    { method: 'DELETE' },
  )
  return data.cart
}

export async function quoteDelivery(input: {
  cartId: string
  pincode: string
}): Promise<ApiDeliveryQuote> {
  return medusaFetch<ApiDeliveryQuote>(
    '/store/tkm/delivery-quote',
    jsonBody({ cartId: input.cartId, pincode: input.pincode }),
  )
}

export async function placeOrder(input: {
  cartId: string
  address: CheckoutAddress
  paymentMethod: 'upi' | 'cod'
  turnstileToken: string
  idempotencyKey: string
}): Promise<ApiCheckoutOrder> {
  const data = await medusaFetch<{ order: ApiCheckoutOrder }>(
    '/store/tkm/checkout',
    jsonBody({
      cartId: input.cartId,
      address: input.address,
      paymentMethod: input.paymentMethod,
      turnstileToken: input.turnstileToken,
      idempotencyKey: input.idempotencyKey,
    }),
  )
  return data.order
}

export async function getOrder(id: string, token: string): Promise<ApiOrderView | null> {
  if (!/^order_[A-Za-z0-9]{10,}$/.test(id) || !/^[A-Za-z0-9._-]{20,500}$/.test(token)) {
    return null
  }
  try {
    return await medusaFetch<ApiOrderView>(
      `/store/tkm/orders/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`,
    )
  } catch (error) {
    if (error instanceof MedusaError && error.status === 404) return null
    throw error
  }
}

export async function submitUpiProof(input: {
  orderId: string
  token: string
  utr: string
  payerNote?: string
  turnstileToken: string
}): Promise<{ status: string; message: string }> {
  return medusaFetch<{ status: string; message: string }>(
    `/store/tkm/orders/${encodeURIComponent(input.orderId)}/upi-proof`,
    jsonBody({
      token: input.token,
      utr: input.utr,
      payerNote: input.payerNote,
      turnstileToken: input.turnstileToken,
    }),
  )
}

/** A sentence safe to show a customer. Never includes a stack trace or SQL. */
export function userMessage(error: unknown): string {
  if (error instanceof MedusaError) {
    if (error.detail) return error.detail
    if (error.status === 403) return 'Please complete the verification and try again.'
    if (error.status === 409) return 'That request is already being processed.'
    if (error.status === 422) return 'Please check the details and try again.'
  }
  return 'Something went wrong. Nothing has been charged. Please try again.'
}
