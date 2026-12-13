import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { loadCart } from '../../../../../lib/tkm/cart'

interface Params extends Record<string, unknown> {
  id: string
}

/** GET /store/tkm/carts/:id — a fresh, server-computed snapshot of the cart. */
export async function GET(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
): Promise<void> {
  const cart = await loadCart(req.scope, req.params.id)
  if (!cart) {
    res.status(404).json({ error: 'Cart not found' })
    return
  }
  res.setHeader('Cache-Control', 'no-store')
  res.json({ cart })
}
