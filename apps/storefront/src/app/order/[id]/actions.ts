'use server'

import {
  assertTrustedForm,
  readText,
  turnstileTokenFrom,
} from '@/lib/cart-session'
import { submitUpiProof, userMessage } from '@/lib/tkm-api'

/**
 * Record a UPI reference for an unpaid order.
 *
 * The order token is passed back in a hidden field, checked again by the
 * backend. The amount is never sent: the backend reads it from the order.
 */
export interface UpiProofState {
  error: string | null
  submitted: boolean
}

export async function submitUpiProofAction(
  _previous: UpiProofState,
  formData: FormData,
): Promise<UpiProofState> {
  try {
    await assertTrustedForm(formData)

    const orderId = readText(formData, 'orderId', 120)
    const token = readText(formData, 'token', 500)
    const utr = readText(formData, 'utr', 12)
    const payerNote = readText(formData, 'payerNote', 120)

    if (!orderId || !token) {
      return {
        error: 'This payment page is incomplete. Open the link from your order email.',
        submitted: false,
      }
    }
    if (!/^[0-9]{12}$/.test(utr)) {
      return {
        error: 'The UTR is the 12-digit number shown in your UPI app after payment.',
        submitted: false,
      }
    }

    const turnstileToken = turnstileTokenFrom(formData)
    if (!turnstileToken) {
      return { error: 'Please complete the verification and try again.', submitted: false }
    }

    await submitUpiProof({
      orderId,
      token,
      utr,
      payerNote: payerNote || undefined,
      turnstileToken,
    })

    // The page reloads itself with `proof=submitted` once this returns. Doing the
    // refresh in the component, not with redirect() here, keeps the action's
    // result available long enough to show a message and avoids a second
    // server-action round trip.
    return { error: null, submitted: true }
  } catch (error) {
    return { error: userMessage(error), submitted: false }
  }
}
