import { createHash } from 'node:crypto'
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { writeAudit, type Db } from '../../../../../../lib/tkm/db'
import { latestUpiPayment, loadOrder } from '../../../../../../lib/tkm/orders'
import { firstIssue, upiProofSchema } from '../../../../../../lib/tkm/schemas'
import { verifyOrderToken } from '../../../../../../lib/tkm/token'
import { verifyTurnstile } from '../../../../../../lib/tkm/turnstile'

interface Params extends Record<string, unknown> {
  id: string
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === '23505'
  )
}

function hashIp(ip: string | undefined): string | null {
  if (!ip) return null
  const secret = process.env.ORDER_TOKEN_SECRET ?? ''
  return createHash('sha256').update(`${ip}|${secret}`).digest('hex')
}

/**
 * POST /store/tkm/orders/:id/upi-proof
 *
 * Records the customer's 12-digit UTR against an unpaid UPI order.
 *
 * - the order is identified by the same HMAC token as tracking,
 * - the amount comes from the order, never from the request,
 * - the database UNIQUE constraint on `utr` is the real anti-replay control;
 *   a duplicate is reported to the customer, not silently ignored,
 * - a screenshot upload is intentionally deferred until private R2 storage is
 *   configured; the UTR plus the bank statement is the proof.
 */
export async function POST(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
): Promise<void> {
  const parsed = upiProofSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error) })
    return
  }
  const input = parsed.data

  if (!verifyOrderToken(input.token, req.params.id)) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  const order = await loadOrder(req.scope, req.params.id)
  if (!order) {
    res.status(404).json({ error: 'Order not found' })
    return
  }
  if (order.paymentMethod !== 'upi') {
    res.status(422).json({ error: 'This order is not paid by UPI' })
    return
  }
  if (order.paymentStatus === 'captured' || order.paymentStatus === 'partially_captured') {
    res.status(409).json({ error: 'This order is already marked as paid' })
    return
  }

  const existing = await latestUpiPayment(req.scope, order.id)
  if (existing && existing.status !== 'rejected') {
    res.status(200).json({
      status: existing.status,
      utr: existing.utr,
      message:
        existing.status === 'verified'
          ? 'This payment has already been verified.'
          : 'Your payment reference is already with us. We will confirm it against the bank statement.',
    })
    return
  }

  const verify = await verifyTurnstile(input.turnstileToken, req.ip)
  if (!verify.success) {
    res.status(403).json({ error: 'Please complete the verification and try again' })
    return
  }

  const db = req.scope.resolve<Db>(ContainerRegistrationKeys.PG_CONNECTION)

  let paymentId: string | null = null
  try {
    const inserted = (await db('upi_payment')
      .insert({
        order_id: order.id,
        order_public_ref: String(order.displayId ?? order.id),
        amount_paise: order.totalPaise,
        utr: input.utr,
        payer_note: input.payerNote ?? null,
        status: 'awaiting_verification',
        submitted_ip_hash: hashIp(req.ip),
      })
      .returning('id')) as unknown as { id: string }[]
    paymentId = inserted[0]?.id ?? null
  } catch (error) {
    if (isUniqueViolation(error)) {
      res.status(409).json({
        error:
          'That UTR has already been submitted. If you paid for this order, contact the shop with your bank reference.',
      })
      return
    }
    console.error('Could not store UPI proof', error)
    res.status(500).json({ error: 'Your payment reference could not be saved. Please try again.' })
    return
  }

  await writeAudit(db, {
    actorType: 'customer',
    action: 'upi.proof.submit',
    entityType: 'order',
    entityId: order.id,
    requestId: req.headers['x-request-id'] as string | undefined,
    userAgent: req.headers['user-agent'] as string | undefined,
    ipHash: hashIp(req.ip),
    // Keep the UTR in its own table (needed for bank reconciliation) and out of
    // the general audit log, which is meant to hold no customer financial data.
    metadata: { upiPaymentId: paymentId, amountPaise: order.totalPaise },
  })

  res.status(201).json({
    status: 'awaiting_verification',
    utr: input.utr,
    message:
      'Thank you. We will check your payment against our bank statement and confirm by email.',
  })
}
