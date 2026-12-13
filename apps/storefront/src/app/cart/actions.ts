'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  assertTrustedForm,
  cartForMutation,
  readText,
  safeReturnTo,
} from '@/lib/cart-session'
import {
  addCatalogueLine,
  addCustomLine,
  removeLine,
  updateLine,
  userMessage,
} from '@/lib/tkm-api'

/**
 * Cart mutations. Every action:
 *  - rejects a cross-origin or token-less form,
 *  - reads the cart id from the HttpOnly cookie, never from the request body,
 *  - lets the backend resolve prices, and
 *  - redirects with a short, safe error sentence on failure.
 *
 * `revalidatePath` refreshes the header count and the cart page after a change.
 */

function parseQuantity(formData: FormData): number {
  const raw = Number(readText(formData, 'quantity', 4))
  if (!Number.isInteger(raw) || raw < 1 || raw > 10) return 1
  return raw
}

function withError(path: string, message: string): string {
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}cartError=${encodeURIComponent(message)}`
}

function refreshCartViews(): void {
  revalidatePath('/cart')
  revalidatePath('/', 'layout')
}

export async function addCatalogueToCartAction(formData: FormData): Promise<void> {
  const returnTo = safeReturnTo(readText(formData, 'returnTo', 300))
  let failure: string | null = null

  try {
    await assertTrustedForm(formData)
    const variantId = readText(formData, 'variantId', 120)
    if (!variantId) throw new Error('Please choose a size and colour.')

    const cart = await cartForMutation()
    await addCatalogueLine({ cartId: cart.id, variantId, quantity: parseQuantity(formData) })
  } catch (error) {
    failure = userMessage(error)
  }

  if (failure) redirect(withError(returnTo, failure))

  refreshCartViews()
  redirect('/cart')
}

export async function addCustomToCartAction(formData: FormData): Promise<void> {
  const returnTo = safeReturnTo(readText(formData, 'returnTo', 300))
  let failure: string | null = null

  try {
    await assertTrustedForm(formData)
    const productId = readText(formData, 'productId', 120)
    const widthCm = Number(readText(formData, 'widthCm', 4))
    const lengthCm = Number(readText(formData, 'lengthCm', 4))
    if (!productId) throw new Error('Please choose a mat.')
    if (!Number.isInteger(widthCm) || !Number.isInteger(lengthCm)) {
      throw new Error('Enter the width and length in whole centimetres.')
    }

    const cart = await cartForMutation()
    await addCustomLine({
      cartId: cart.id,
      productId,
      widthCm,
      lengthCm,
      quantity: parseQuantity(formData),
    })
  } catch (error) {
    failure = userMessage(error)
  }

  if (failure) redirect(withError(returnTo, failure))

  refreshCartViews()
  redirect('/cart')
}

export async function updateLineAction(formData: FormData): Promise<void> {
  let failure: string | null = null

  try {
    await assertTrustedForm(formData)
    const lineId = readText(formData, 'lineId', 120)
    if (!lineId) throw new Error('That item is no longer in your cart.')

    const cart = await cartForMutation()
    await updateLine({ cartId: cart.id, lineId, quantity: parseQuantity(formData) })
  } catch (error) {
    failure = userMessage(error)
  }

  refreshCartViews()
  redirect(failure ? withError('/cart', failure) : '/cart')
}

export async function removeLineAction(formData: FormData): Promise<void> {
  let failure: string | null = null

  try {
    await assertTrustedForm(formData)
    const lineId = readText(formData, 'lineId', 120)
    if (!lineId) throw new Error('That item is no longer in your cart.')

    const cart = await cartForMutation()
    await removeLine({ cartId: cart.id, lineId })
  } catch (error) {
    failure = userMessage(error)
  }

  refreshCartViews()
  redirect(failure ? withError('/cart', failure) : '/cart')
}
