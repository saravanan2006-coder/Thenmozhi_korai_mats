/**
 * Indian address validation, shared by checkout, the bulk form and the admin.
 * Validating in one place means the browser and the server agree exactly.
 */
import { z } from 'zod'

/** 6 digits, first digit 1-9. 0-prefixed pincodes do not exist in India. */
export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit pincode')

/** Indian mobile numbers: 10 digits starting 6-9. Spaces/dashes are stripped. */
export const indianMobileSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^[6-9][0-9]{9}$/, 'Enter a 10-digit mobile number'))

/** Optional +91 prefix tolerated, then normalised away. */
export const indianMobileWithCountryCodeSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, '').replace(/^\+?91/, ''))
  .pipe(z.string().regex(/^[6-9][0-9]{9}$/, 'Enter a valid Indian mobile number'))

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const

export const stateSchema = z.enum(INDIAN_STATES)

/** Bounded text: rejects empty strings and stops a 1 MB "name" at the edge. */
const nameField = (label: string, min = 2, max = 80) =>
  z
    .string()
    .trim()
    .min(min, `${label} is too short`)
    .max(max, `${label} is too long`)

export const addressSchema = z.object({
  fullName: nameField('Full name'),
  phone: indianMobileSchema,
  email: z.string().trim().email('Enter a valid email').max(254).optional(),
  line1: nameField('Address', 4, 160),
  line2: z.string().trim().max(160).optional(),
  landmark: z.string().trim().max(120).optional(),
  city: nameField('City', 2, 80),
  state: stateSchema,
  pincode: pincodeSchema,
  addressType: z.enum(['home', 'work']).default('home'),
})

export type AddressInput = z.infer<typeof addressSchema>

/**
 * A delivery address is only usable once we know the pincode is serviceable.
 * That check needs the database, so it is separate from shape validation.
 */
export const addressWithServiceabilitySchema = addressSchema.extend({
  serviceable: z.literal(true, {
    errorMap: () => ({ message: 'We do not deliver to this pincode yet' }),
  }),
  zoneCode: z.string().min(1),
})
