import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { createCartWorkflow } from '@medusajs/medusa/core-flows'
import { loadCart } from '../../../../lib/tkm/cart'

/**
 * POST /store/tkm/carts — start a cart.
 *
 * The storefront keeps the returned cart id in an HttpOnly cookie. The id is a
 * random Medusa identifier, so it acts as a bearer token for that one cart; it
 * is never used to authorise an order (orders need their own HMAC token).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = (await query.graph({
    entity: 'region',
    fields: ['id', 'currency_code'],
    filters: { currency_code: 'inr' },
  })) as unknown as { data: { id: string }[] }

  const region = data[0]
  if (!region) {
    res.status(500).json({ error: 'No INR region is configured' })
    return
  }

  const { result } = await createCartWorkflow(req.scope).run({
    input: { region_id: region.id },
  })

  const cart = await loadCart(req.scope, result.id)
  res.status(201).json({ cart })
}
