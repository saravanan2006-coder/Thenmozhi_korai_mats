import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils'
import { addToCartWorkflow } from '@medusajs/medusa/core-flows'
import { loadCart, type CartView } from '../../../../../../lib/tkm/cart'
import {
  DEFAULT_CUSTOM_SIZE_LIMITS,
  areaSqFt,
  paiseToMajor,
  quoteCustomSize,
  type CustomSizeLimits,
} from '../../../../../../lib/tkm/pricing'
import { firstIssue, addLineSchema } from '../../../../../../lib/tkm/schemas'
import { readSetting, type Db } from '../../../../../../lib/tkm/db'

interface Params extends Record<string, unknown> {
  id: string
}

interface ProductRecord {
  id: string
  title: string
  handle: string
  thumbnail: string | null
  status?: string
  metadata?: Record<string, unknown> | null
}

const MAX_LINES = 20

async function customSizeLimits(req: MedusaRequest): Promise<CustomSizeLimits> {
  const db = req.scope.resolve<Db>(ContainerRegistrationKeys.PG_CONNECTION)
  const read = async (key: string, fallback: number): Promise<number> => {
    const value = await readSetting(db, key)
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : fallback
  }

  return {
    ...DEFAULT_CUSTOM_SIZE_LIMITS,
    maxShortSideCm: await read(
      'custom_size_max_short_side_cm',
      DEFAULT_CUSTOM_SIZE_LIMITS.maxShortSideCm,
    ),
    maxLongSideCm: await read(
      'custom_size_max_long_side_cm',
      DEFAULT_CUSTOM_SIZE_LIMITS.maxLongSideCm,
    ),
    maxAreaSqFt: await read('custom_size_max_area_sqft', DEFAULT_CUSTOM_SIZE_LIMITS.maxAreaSqFt),
  }
}

function readRate(metadata: Record<string, unknown> | null | undefined): number | null {
  const raw = metadata?.custom_size_rate_paise_per_sqft
  const value = typeof raw === 'string' ? Number(raw) : raw
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null
}

function fail(res: MedusaResponse, status: number, message: string): void {
  res.status(status).json({ error: message })
}

/**
 * POST /store/tkm/carts/:id/lines
 *
 * Two ways to add a mat:
 *  - `variantId`: a catalogue variant. The browser never sends a price; Medusa
 *    resolves the current price and inventory reservation.
 *  - `productId` + `widthCm` + `lengthCm`: a custom size. The server reads the
 *    mat's admin rate and computes the price itself. A browser-sent price is
 *    ignored because none is read from the request.
 */
export async function POST(
  req: MedusaRequest<unknown, Params>,
  res: MedusaResponse,
): Promise<void> {
  const cartId = req.params.id
  const parsed = addLineSchema.safeParse(req.body)
  if (!parsed.success) {
    fail(res, 400, firstIssue(parsed.error))
    return
  }
  const line = parsed.data

  const existing = await loadCart(req.scope, cartId)
  if (!existing) {
    fail(res, 404, 'Cart not found')
    return
  }
  if (existing.lines.length >= MAX_LINES) {
    fail(res, 422, `A cart can hold at most ${MAX_LINES} different mats`)
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  if (line.variantId) {
    const { data } = (await query.graph({
      entity: 'variant',
      fields: ['id', 'product.status'],
      filters: { id: line.variantId },
    })) as unknown as { data: { id: string; product?: { status?: string } }[] }

    const variant = data[0]
    if (!variant || variant.product?.status !== 'published') {
      fail(res, 404, 'That mat is not available')
      return
    }

    await addToCartWorkflow(req.scope).run({
      input: {
        cart_id: cartId,
        items: [{ variant_id: line.variantId, quantity: line.quantity }],
      },
    })
  } else {
    const productModule = req.scope.resolve(Modules.PRODUCT)
    let product: ProductRecord
    try {
      product = (await productModule.retrieveProduct(line.productId as string, {
        select: ['id', 'title', 'handle', 'thumbnail', 'status', 'metadata'],
      })) as ProductRecord
    } catch {
      fail(res, 404, 'That mat is not available')
      return
    }

    if (product.status !== 'published') {
      fail(res, 404, 'That mat is not available')
      return
    }

    const rate = readRate(product.metadata)
    if (rate === null) {
      fail(
        res,
        422,
        'This mat does not have a custom-size rate. Please ask the shop for a quote.',
      )
      return
    }

    let quote
    try {
      quote = quoteCustomSize({
        widthCm: line.widthCm as number,
        lengthCm: line.lengthCm as number,
        ratePaisePerSqFt: rate,
        limits: await customSizeLimits(req),
      })
    } catch (error) {
      fail(res, 422, error instanceof Error ? error.message : 'That size cannot be ordered')
      return
    }

    if (quote.requiresManualQuote) {
      fail(res, 422, 'This mat is quoted by hand. Please ask the shop before ordering.')
      return
    }

    await addToCartWorkflow(req.scope).run({
      input: {
        cart_id: cartId,
        items: [
          {
            title: `Custom size — ${quote.widthCm} × ${quote.lengthCm} cm`,
            subtitle: product.title,
            product_id: product.id,
            product_title: product.title,
            product_handle: product.handle,
            thumbnail: product.thumbnail ?? undefined,
            quantity: line.quantity,
            // Unit price in Medusa's major units. The paise value was computed
            // on this server from the admin rate; it did not come from a browser.
            unit_price: paiseToMajor(quote.pricePaise),
            requires_shipping: true,
            metadata: {
              custom_size_width_cm: quote.widthCm,
              custom_size_length_cm: quote.lengthCm,
              custom_size_area_sqft: areaSqFt(quote.widthCm, quote.lengthCm).toFixed(2),
              custom_size_rate_paise_per_sqft: rate,
            },
          },
        ],
      },
    })
  }

  const cart: CartView | null = await loadCart(req.scope, cartId)
  res.status(201).json({ cart })
}
