'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { addressSchema, pincodeSchema } from '@tkm/shared'
import {
  assertTrustedForm,
  clearCartId,
  getCurrentCart,
  readText,
  turnstileTokenFrom,
} from '@/lib/cart-session'
import {
  placeOrder,
  quoteDelivery,
  userMessage,
  type ApiDeliveryQuote,
  type CheckoutAddress,
} from '@/lib/tkm-api'

/**
 * Checkout actions.
 *
 * Both run on the server. The browser sends text fields only; the cart id comes
 * from the HttpOnly cookie, and every amount is recomputed by the backend.
 */

export interface QuoteState {
  ok: boolean
  quote?: ApiDeliveryQuote
  error?: string
}

export interface PlaceOrderState {
  error: string | null
}

/** "Check delivery" — read-only, but still origin + CSRF checked. */
export async function quoteDeliveryAction(formData: FormData): Promise<QuoteState> {
  try {
    await assertTrustedForm(formData)
    const pincode = pincodeSchema.safeParse(readText(formData, 'pincode', 6))
    if (!pincode.success) {
      return { ok: false, error: 'Enter a 6-digit pincode.' }
    }

    const cart = await getCurrentCart()
    if (!cart || cart.lines.length === 0) {
      return { ok: false, error: 'Your cart is empty.' }
    }

    const quote = await quoteDelivery({ cartId: cart.id, pincode: pincode.data })
    return { ok: true, quote }
  } catch (error) {
    return { ok: false, error: userMessage(error) }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export async function placeOrderAction(
  _previous: PlaceOrderState,
  formData: FormData,
): Promise<PlaceOrderState> {
  // redirect() must be called outside try/catch: it throws a control-flow error
  // that a catch block would otherwise mistake for a failure.
  let destination: string | null = null

  try {
    await assertTrustedForm(formData)

    const parsed = addressSchema.safeParse({
      fullName: readText(formData, 'fullName', 80),
      phone: readText(formData, 'phone', 16),
      email: readText(formData, 'email', 254) || undefined,
      line1: readText(formData, 'line1', 160),
      line2: readText(formData, 'line2', 160) || undefined,
      landmark: readText(formData, 'landmark', 120) || undefined,
      city: readText(formData, 'city', 80),
      state: readText(formData, 'state', 80),
      pincode: readText(formData, 'pincode', 6),
      addressType: readText(formData, 'addressType', 8) === 'work' ? 'work' : 'home',
    })

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Please check the address details.' }
    }
    if (!parsed.data.email) {
      return { error: 'Enter an email address so we can send your order updates.' }
    }

    const paymentMethod =
      readText(formData, 'paymentMethod', 8) === 'cod' ? ('cod' as const) : ('upi' as const)

    const idempotencyKey = readText(formData, 'idempotencyKey', 36)
    if (!UUID.test(idempotencyKey)) {
      return { error: 'This form has expired. Please reload the page and try again.' }
    }

    const turnstileToken = turnstileTokenFrom(formData)
    if (!turnstileToken) {
      return { error: 'Please complete the verification and try again.' }
    }

    const cart = await getCurrentCart()
    if (!cart || cart.lines.length === 0) {
      return { error: 'Your cart is empty.' }
    }

    const order = await placeOrder({
      cartId: cart.id,
      address: parsed.data as CheckoutAddress,
      paymentMethod,
      turnstileToken,
      idempotencyKey,
    })

    await clearCartId()
    revalidatePath('/', 'layout')

    destination = `/order/${encodeURIComponent(order.id)}?token=${encodeURIComponent(order.token)}`
  } catch (error) {
    return { error: userMessage(error) }
  }

  if (destination) redirect(destination)

  // TypeScript needs a return; in practice the redirect above always fires.
  return { error: null }
}
