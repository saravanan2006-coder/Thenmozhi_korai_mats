import { z } from 'zod'

/**
 * Backend-side request schemas. They mirror packages/shared but are duplicated
 * because the Medusa backend is CommonJS and cannot import the ESM shared
 * package. The storefront validates the same shape before sending it, so a user
 * sees a friendly error early; the server validates again because a browser
 * can send anything.
 */

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit pincode')

export const phoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, '').replace(/^\+?91/, ''))
  .pipe(z.string().regex(/^[6-9][0-9]{9}$/, 'Enter a 10-digit mobile number'))

const nameField = (label: string, min = 2, max = 80) =>
  z.string().trim().min(min, `${label} is too short`).max(max, `${label} is too long`)

export const addressSchema = z.object({
  fullName: nameField('Full name'),
  phone: phoneSchema,
  email: z.string().trim().email('Enter a valid email').max(254).optional(),
  line1: nameField('Address', 4, 160),
  line2: z.string().trim().max(160).optional(),
  landmark: z.string().trim().max(120).optional(),
  city: nameField('City', 2, 80),
  state: nameField('State', 2, 80),
  pincode: pincodeSchema,
  addressType: z.enum(['home', 'work']).default('home'),
})

export type Address = z.infer<typeof addressSchema>

const lineBase = z.object({
  quantity: z.number().int().min(1).max(10),
})

/** A catalogue line picks a Medusa variant; a custom line names the mat + size. */
export const addLineSchema = z
  .object({
    variantId: z.string().trim().min(1).max(120).optional(),
    productId: z.string().trim().min(1).max(120).optional(),
    widthCm: z.number().int().min(40).max(183).optional(),
    lengthCm: z.number().int().min(40).max(183).optional(),
    quantity: lineBase.shape.quantity,
  })
  .refine(
    (line) => {
      const catalogue = Boolean(line.variantId)
      const custom = Boolean(line.productId && line.widthCm && line.lengthCm)
      return catalogue !== custom
    },
    { message: 'A line is either a catalogue variant or a custom size, not both' },
  )

export const updateLineSchema = lineBase

export const deliveryQuoteSchema = z.object({
  cartId: z.string().trim().min(1).max(120),
  pincode: pincodeSchema,
})

export const checkoutSchema = z.object({
  cartId: z.string().trim().min(1).max(120),
  address: addressSchema,
  paymentMethod: z.enum(['upi', 'cod']),
  turnstileToken: z.string().min(1).max(2048),
  idempotencyKey: z.string().uuid(),
})

export const upiProofSchema = z.object({
  token: z.string().min(10).max(500),
  utr: z
    .string()
    .trim()
    .regex(/^[0-9]{12}$/, 'The UTR is the 12-digit number shown in your UPI app'),
  payerNote: z.string().trim().max(120).optional(),
  turnstileToken: z.string().min(1).max(2048),
})

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'The request is not valid'
}
