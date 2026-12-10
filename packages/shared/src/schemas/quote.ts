/**
 * Bulk-quote request (hotels, studios, shops). Mirrors the database CHECK
 * constraints in database/schema.sql so a bad request never reaches the DB.
 */
import { z } from 'zod'
import { indianMobileSchema, pincodeSchema, stateSchema } from './address'

export const bulkQuoteSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  phone: indianMobileSchema,
  city: z.string().trim().min(2).max(80),
  state: stateSchema,
  pincode: pincodeSchema,
  quantityUnits: z.number().int().min(1).max(100_000),
  sizesNeeded: z.string().trim().max(500).optional(),
  message: z.string().trim().max(2000).optional(),
  turnstileToken: z.string().min(1).max(2048),
})

export type BulkQuoteInput = z.infer<typeof bulkQuoteSchema>

export const QUOTE_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost', 'spam'] as const
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]
