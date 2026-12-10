/**
 * Manual UPI payment proof.
 *
 * The UTR is the bank's own reference. It is exactly 12 digits for UPI and it
 * is the anti-replay key: the database has a UNIQUE index, so the same payment
 * can never be claimed against two orders.
 */
import { z } from 'zod'

export const utrSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{12}$/, 'The UTR is the 12-digit number shown in your UPI app')

export const upiProofSchema = z.object({
  orderId: z.string().trim().min(1).max(120),
  /** Recomputed server-side from the order; never trusted from the body. */
  amountPaise: z.number().int().positive().optional(),
  utr: utrSchema,
  payerNote: z.string().trim().max(120).optional(),
  /** Media id returned by our upload endpoint after a screenshot was stored. */
  screenshotMediaId: z.string().uuid().optional(),
  turnstileToken: z.string().min(1).max(2048),
})

export type UpiProofInput = z.infer<typeof upiProofSchema>

/**
 * A screenshot alone is not proof, and a UTR alone is not proof: the admin
 * checks both against the bank app before marking a payment verified.
 */
export const UPI_STATUSES = ['awaiting_verification', 'verified', 'rejected'] as const
export type UpiStatus = (typeof UPI_STATUSES)[number]
