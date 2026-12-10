/**
 * Cart line validation. A line is a Medusa variant plus a quantity, or a
 * custom-size request that the server prices from the admin's rate.
 */
import { z } from 'zod'

export const MAX_LINES_PER_CART = 20
export const MAX_QUANTITY_PER_LINE = 10

export const customSizeSchema = z.object({
  widthCm: z.number().int().min(40).max(300),
  lengthCm: z.number().int().min(60).max(600),
})

export const cartLineSchema = z
  .object({
    /** Medusa variant id. Empty only for a custom-size line. */
    variantId: z.string().trim().min(1).max(120).optional(),
    quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_LINE),
    customSize: customSizeSchema.optional(),
    /** Set by the server after it has priced the line; the client cannot set it. */
    unitPricePaise: z.number().int().nonnegative().optional(),
  })
  .refine((line) => Boolean(line.variantId) !== Boolean(line.customSize), {
    message: 'A line is either a catalogue variant or a custom size, not both',
  })

export type CartLineInput = z.infer<typeof cartLineSchema>

export const cartSchema = z.object({
  lines: z.array(cartLineSchema).min(1).max(MAX_LINES_PER_CART),
  /** Idempotency key generated once per checkout attempt by the browser. */
  idempotencyKey: z.string().uuid().optional(),
})

export type CartInput = z.infer<typeof cartSchema>
