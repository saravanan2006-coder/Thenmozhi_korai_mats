import type { MedusaContainer } from '@medusajs/framework/types'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { asInteger } from './db'
import { majorToPaise } from './pricing'

export interface OrderLineView {
  id: string
  title: string
  subtitle: string | null
  thumbnail: string | null
  quantity: number
  unitPricePaise: number
  lineTotalPaise: number
  customSize: { widthCm: number; lengthCm: number } | null
}

export interface OrderView {
  id: string
  displayId: number | null
  status: string
  paymentStatus: string
  fulfillmentStatus: string
  createdAt: string | null
  currencyCode: string
  email: string | null
  lines: OrderLineView[]
  subtotalPaise: number
  shippingPaise: number
  discountPaise: number
  totalPaise: number
  shippingAddress: Record<string, unknown> | null
  shippingMethod: { name: string; amountPaise: number; data: Record<string, unknown> } | null
  paymentMethod: 'upi' | 'cod' | null
}

interface RawLine {
  id: string
  title?: string | null
  subtitle?: string | null
  thumbnail?: string | null
  quantity?: number | string | null
  unit_price?: number | string | null
  total?: number | string | null
  metadata?: Record<string, unknown> | null
}

interface RawOrder {
  id: string
  display_id?: number | null
  status?: string
  payment_status?: string
  fulfillment_status?: string
  created_at?: string | null
  currency_code?: string
  email?: string | null
  subtotal?: number | string
  item_subtotal?: number | string
  shipping_total?: number | string
  discount_total?: number | string
  total?: number | string
  metadata?: Record<string, unknown> | null
  items?: RawLine[]
  shipping_address?: Record<string, unknown> | null
  shipping_methods?: { name?: string; amount?: number | string; data?: Record<string, unknown> }[]
}

function readCustomSize(
  metadata: Record<string, unknown> | null | undefined,
): { widthCm: number; lengthCm: number } | null {
  const width = asInteger(metadata?.custom_size_width_cm)
  const length = asInteger(metadata?.custom_size_length_cm)
  return width !== null && length !== null ? { widthCm: width, lengthCm: length } : null
}

export async function loadOrder(
  container: MedusaContainer,
  orderId: string,
): Promise<OrderView | null> {
  if (!/^order_[A-Za-z0-9]{10,}$/.test(orderId)) return null

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = (await query.graph({
    entity: 'order',
    fields: [
      'id',
      'display_id',
      'status',
      'payment_status',
      'fulfillment_status',
      'created_at',
      'currency_code',
      'email',
      'subtotal',
      'item_subtotal',
      'shipping_total',
      'discount_total',
      'total',
      'metadata',
      'items.id',
      'items.title',
      'items.subtitle',
      'items.thumbnail',
      'items.quantity',
      'items.unit_price',
      'items.total',
      'items.metadata',
      'shipping_address.*',
      'shipping_methods.name',
      'shipping_methods.amount',
      'shipping_methods.data',
    ],
    filters: { id: orderId },
  })) as unknown as { data: RawOrder[] }

  const order = data[0]
  if (!order) return null

  const method = order.shipping_methods?.[0]
  const paymentMethodRaw = order.metadata?.tkm_payment_method
  const paymentMethod =
    paymentMethodRaw === 'upi' || paymentMethodRaw === 'cod' ? paymentMethodRaw : null

  return {
    id: order.id,
    displayId: order.display_id ?? null,
    status: order.status ?? 'pending',
    paymentStatus: order.payment_status ?? 'awaiting',
    fulfillmentStatus: order.fulfillment_status ?? 'not_fulfilled',
    createdAt: order.created_at ?? null,
    currencyCode: order.currency_code ?? 'inr',
    email: order.email ?? null,
    lines: (order.items ?? []).map((item) => ({
      id: item.id,
      title: item.title ?? 'Mat',
      subtitle: item.subtitle ?? null,
      thumbnail: item.thumbnail ?? null,
      quantity: asInteger(item.quantity) ?? 0,
      unitPricePaise: majorToPaise(item.unit_price ?? 0),
      lineTotalPaise: majorToPaise(item.total ?? 0),
      customSize: readCustomSize(item.metadata),
    })),
    subtotalPaise: majorToPaise(order.item_subtotal ?? order.subtotal ?? 0),
    shippingPaise: majorToPaise(order.shipping_total ?? 0),
    discountPaise: majorToPaise(order.discount_total ?? 0),
    totalPaise: majorToPaise(order.total ?? 0),
    shippingAddress: order.shipping_address ?? null,
    shippingMethod: method
      ? {
          name: method.name ?? 'Delivery',
          amountPaise: majorToPaise(method.amount ?? 0),
          data: method.data ?? {},
        }
      : null,
    paymentMethod,
  }
}

export interface UpiPaymentRow {
  utr: string
  status: 'awaiting_verification' | 'verified' | 'rejected'
  amount_paise: string | number
  rejection_reason: string | null
  created_at: string
}

export async function latestUpiPayment(
  container: MedusaContainer,
  orderId: string,
): Promise<UpiPaymentRow | null> {
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const row = (await db('upi_payment')
    .select('utr', 'status', 'amount_paise', 'rejection_reason', 'created_at')
    .where({ order_id: orderId })
    .orderBy('created_at', 'desc')
    .first()) as UpiPaymentRow | undefined
  return row ?? null
}
