import type { MedusaContainer } from '@medusajs/framework/types'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { asInteger } from './db'
import { majorToPaise } from './pricing'

/**
 * A cart as the storefront is allowed to see it. Amounts are integers in paise.
 * Nothing here is accepted back from the browser: the server reads the cart,
 * recalculates, and returns a fresh snapshot after every change.
 */
export interface CartLineView {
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

export interface CartView {
  id: string
  email: string | null
  currencyCode: string
  lines: CartLineView[]
  itemCount: number
  subtotalPaise: number
  shippingPaise: number
  discountPaise: number
  totalPaise: number
  shippingAddress: Record<string, unknown> | null
  paymentCollectionId: string | null
}

interface RawLine {
  id: string
  title?: string | null
  subtitle?: string | null
  thumbnail?: string | null
  quantity?: number | string | null
  unit_price?: number | string | null
  total?: number | string | null
  variant_id?: string | null
  product_id?: string | null
  metadata?: Record<string, unknown> | null
}

interface RawCart {
  id: string
  email?: string | null
  currency_code?: string
  subtotal?: number | string
  item_subtotal?: number | string
  shipping_total?: number | string
  discount_total?: number | string
  total?: number | string
  items?: RawLine[]
  shipping_address?: Record<string, unknown> | null
  payment_collection?: { id?: string } | null
}

function readCustomSize(metadata: Record<string, unknown> | null | undefined): {
  widthCm: number
  lengthCm: number
} | null {
  const width = asInteger(metadata?.custom_size_width_cm)
  const length = asInteger(metadata?.custom_size_length_cm)
  return width !== null && length !== null ? { widthCm: width, lengthCm: length } : null
}

export async function loadCart(
  container: MedusaContainer,
  cartId: string,
): Promise<CartView | null> {
  if (!/^cart_[A-Za-z0-9]{10,}$/.test(cartId)) return null

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = (await query.graph({
    entity: 'cart',
    fields: [
      'id',
      'email',
      'currency_code',
      'subtotal',
      'shipping_total',
      'discount_total',
      'total',
      'items.id',
      'items.title',
      'items.subtitle',
      'items.thumbnail',
      'items.quantity',
      'items.unit_price',
      'items.total',
      'items.variant_id',
      'items.product_id',
      'items.metadata',
      'shipping_address.*',
      'payment_collection.id',
    ],
    filters: { id: cartId },
  })) as unknown as { data: RawCart[] }

  const cart = data[0]
  if (!cart) return null

  const lines: CartLineView[] = (cart.items ?? []).map((item) => {
    const quantity = asInteger(item.quantity) ?? 0
    const unitPricePaise = majorToPaise(item.unit_price ?? 0)
    const lineTotalPaise = majorToPaise(item.total ?? 0)
    return {
      id: item.id,
      title: item.title ?? 'Mat',
      subtitle: item.subtitle ?? null,
      thumbnail: item.thumbnail ?? null,
      quantity,
      unitPricePaise,
      lineTotalPaise,
      variantId: item.variant_id ?? null,
      productId: item.product_id ?? null,
      customSize: readCustomSize(item.metadata),
    }
  })

  return {
    id: cart.id,
    email: cart.email ?? null,
    currencyCode: cart.currency_code ?? 'inr',
    lines,
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    // Medusa's cart.subtotal includes shipping; item_subtotal is the
    // merchandise value a customer expects to see as "Subtotal".
    subtotalPaise: majorToPaise(cart.item_subtotal ?? cart.subtotal ?? 0),
    shippingPaise: majorToPaise(cart.shipping_total ?? 0),
    discountPaise: majorToPaise(cart.discount_total ?? 0),
    totalPaise: majorToPaise(cart.total ?? 0),
    shippingAddress: cart.shipping_address ?? null,
    paymentCollectionId: cart.payment_collection?.id ?? null,
  }
}
