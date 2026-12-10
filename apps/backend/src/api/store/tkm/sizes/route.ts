import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'

/**
 * Standard size suggestions, admin-editable in `option_suggestion`.
 *
 * The storefront must not keep its own copy of "2 x 6 ft = 61 x 183 cm": the
 * owner can add a size without a deploy. Only active suggestions are returned,
 * in the order the admin set.
 *
 * This is reference data, not a catalogue of what is in stock. Prices and
 * availability always come from the product endpoints.
 */
export interface PublicSize {
  label: string
  widthCm: number
  lengthCm: number
}

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)

  const rows = (await db('option_suggestion')
    .select('label', 'width_cm', 'length_cm')
    .where({ kind: 'size', is_active: true })
    .whereNotNull('width_cm')
    .whereNotNull('length_cm')
    .orderBy([{ column: 'sort_order' }, { column: 'label' }])) as {
    label: string
    width_cm: number
    length_cm: number
  }[]

  const sizes: PublicSize[] = rows
    .filter(
      (row) =>
        typeof row.label === 'string' &&
        Number.isSafeInteger(row.width_cm) &&
        Number.isSafeInteger(row.length_cm),
    )
    .map((row) => ({ label: row.label, widthCm: row.width_cm, lengthCm: row.length_cm }))

  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  res.json({ sizes })
}
