import 'server-only'
import { z } from 'zod'
import { MedusaError, medusaFetch } from './medusa'

/**
 * Standard sizes come from `option_suggestion`, not from this codebase, so the
 * size guide follows whatever the admin adds. Cached for a minute like the rest
 * of the reference data.
 */
const sizeListSchema = z.object({
  sizes: z.array(
    z.object({
      label: z.string().min(1).max(60),
      widthCm: z.number().int().positive(),
      lengthCm: z.number().int().positive(),
    }),
  ),
})

export type SizeSuggestion = z.infer<typeof sizeListSchema>['sizes'][number]

export async function listSizeSuggestions(): Promise<SizeSuggestion[]> {
  const data = await medusaFetch<unknown>('/store/tkm/sizes', {
    revalidate: 60,
    tags: ['sizes'],
  })

  const parsed = sizeListSchema.safeParse(data)
  if (!parsed.success) {
    throw new MedusaError('Size suggestions response did not match the expected shape', 502, null)
  }

  return parsed.data.sizes
}
