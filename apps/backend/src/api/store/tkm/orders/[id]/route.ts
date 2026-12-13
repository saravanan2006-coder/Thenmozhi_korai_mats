import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { readSetting, type Db } from '../../../../../lib/tkm/db'
import { latestUpiPayment, loadOrder } from '../../../../../lib/tkm/orders'
import { verifyOrderToken } from '../../../../../lib/tkm/token'

interface Params extends Record<string, unknown> {
  id: string
}

/**
 * GET /store/tkm/orders/:id?token=…
 *
 * Guest order tracking. The HMAC token is the only credential; without it the
 * order is 404, which also avoids leaking whether an order id exists.
 */
export async function GET(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
): Promise<void> {
  const token = typeof req.query.token === 'string' ? req.query.token : ''
  if (!token || !verifyOrderToken(token, req.params.id)) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  const order = await loadOrder(req.scope, req.params.id)
  if (!order) {
    res.status(404).json({ error: 'Order not found' })
    return
  }

  const db = req.scope.resolve<Db>(ContainerRegistrationKeys.PG_CONNECTION)
  const upiPayment = order.paymentMethod === 'upi' ? await latestUpiPayment(req.scope, order.id) : null

  let upi: Record<string, unknown> | null = null
  if (order.paymentMethod === 'upi') {
    const vpa = await readSetting(db, 'upi_vpa')
    const payeeName = await readSetting(db, 'upi_payee_name')
    upi = {
      vpa: typeof vpa === 'string' ? vpa : null,
      payeeName: typeof payeeName === 'string' ? payeeName : 'Thenmozhi Korai Mats',
      amountPaise: order.totalPaise,
      status: upiPayment?.status ?? 'not_submitted',
      utr: upiPayment?.utr ?? null,
      rejectionReason: upiPayment?.rejection_reason ?? null,
    }
  }

  res.setHeader('Cache-Control', 'no-store')
  res.json({ order, upi })
}
