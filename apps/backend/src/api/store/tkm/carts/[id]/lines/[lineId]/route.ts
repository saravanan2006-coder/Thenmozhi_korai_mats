import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { updateLineItemInCartWorkflow } from '@medusajs/medusa/core-flows'
import { loadCart } from '../../../../../../../lib/tkm/cart'
import { firstIssue, updateLineSchema } from '../../../../../../../lib/tkm/schemas'

interface Params extends Record<string, unknown> {
  id: string
  lineId: string
}

/**
 * PATCH /store/tkm/carts/:id/lines/:lineId — change quantity.
 * DELETE — remove the line.
 *
 * The line id is checked against this cart first, so a line id from another
 * cart cannot be mutated by guessing it.
 */
async function updateQuantity(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
  quantity: number,
): Promise<void> {
  const carts = await loadCart(req.scope, req.params.id)
  if (!carts) {
    res.status(404).json({ error: 'Cart not found' })
    return
  }
  if (!carts.lines.some((line) => line.id === req.params.lineId)) {
    res.status(404).json({ error: 'That item is not in this cart' })
    return
  }

  await updateLineItemInCartWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      item_id: req.params.lineId,
      update: { quantity },
    },
  })

  res.json({ cart: await loadCart(req.scope, req.params.id) })
}

export async function PATCH(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
): Promise<void> {
  const parsed = updateLineSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: firstIssue(parsed.error) })
    return
  }
  await updateQuantity(req, res, parsed.data.quantity)
}

export async function DELETE(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
): Promise<void> {
  // Setting quantity to 0 is the documented way to remove a line item via the
  // workflow; it also refreshes totals in the same transaction.
  await updateQuantity(req, res, 0)
}
