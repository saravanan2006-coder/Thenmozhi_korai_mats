import { DEFAULT_CUSTOM_SIZE_LIMITS, type CustomSizeLimits } from '@tkm/shared'
import { z } from 'zod'

/**
 * Validate the custom-size form before pricing it.
 *
 * Whole centimetres only: a millimetre is not meaningful for a mat, and integer
 * input keeps the paise arithmetic exact. Limits are passed in so the message
 * matches the admin's configured maximum area and the physical bounds.
 */
export interface CustomSizeInput {
  widthCm?: number
  lengthCm?: number
  error?: string
}

export function parseCustomSizeQuery(
  searchParams: Record<string, string | string[] | undefined>,
  limits: Pick<CustomSizeLimits, 'minWidthCm' | 'maxWidthCm' | 'minLengthCm' | 'maxLengthCm'> = DEFAULT_CUSTOM_SIZE_LIMITS,
): CustomSizeInput {
  const first = (value: string | string[] | undefined): string | undefined =>
    Array.isArray(value) ? value[0] : value

  const rawWidth = first(searchParams.width)?.trim()
  const rawLength = first(searchParams.length)?.trim()

  if (!rawWidth && !rawLength) return {}
  if (!rawWidth || !rawLength) {
    return { error: 'Enter both width and length in centimetres.' }
  }

  const widthSchema = z.coerce
    .number({ invalid_type_error: 'Enter the width as a number of centimetres.' })
    .int('Enter the width in whole centimetres.')
    .min(limits.minWidthCm, `Width must be at least ${limits.minWidthCm} cm.`)
    .max(limits.maxWidthCm, `Width must be at most ${limits.maxWidthCm} cm.`)

  const lengthSchema = z.coerce
    .number({ invalid_type_error: 'Enter the length as a number of centimetres.' })
    .int('Enter the length in whole centimetres.')
    .min(limits.minLengthCm, `Length must be at least ${limits.minLengthCm} cm.`)
    .max(limits.maxLengthCm, `Length must be at most ${limits.maxLengthCm} cm.`)

  const width = widthSchema.safeParse(rawWidth)
  if (!width.success) return { error: width.error.issues[0]?.message ?? 'Invalid width.' }

  const length = lengthSchema.safeParse(rawLength)
  if (!length.success) return { error: length.error.issues[0]?.message ?? 'Invalid length.' }

  return { widthCm: width.data, lengthCm: length.data }
}
