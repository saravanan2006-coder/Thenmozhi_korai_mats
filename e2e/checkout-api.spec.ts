import { expect, test, type APIRequestContext } from '@playwright/test'

/**
 * Backend contract tests for the checkout endpoints.
 *
 * These call the Medusa store API directly (not through the storefront) so they
 * can assert the rules the browser must never be able to bend:
 *  - the same idempotency key returns the same order,
 *  - cash on delivery is refused above the admin ceiling,
 *  - one bank UTR cannot be claimed by two orders.
 */

const backend = process.env.MEDUSA_BACKEND_URL ?? 'http://127.0.0.1:9000'
const publishableKey = process.env.MEDUSA_PUBLISHABLE_KEY ?? ''

const headers = {
  'x-publishable-api-key': publishableKey,
  'content-type': 'application/json',
}

const address = {
  fullName: 'API Buyer',
  phone: '9876543212',
  email: 'api@example.com',
  line1: '3 Test Road',
  city: 'Delhi',
  state: 'Delhi',
  pincode: '110001',
  addressType: 'home',
}

test.skip(!publishableKey, 'MEDUSA_PUBLISHABLE_KEY is required')

async function variantId(request: APIRequestContext): Promise<string> {
  const response = await request.get(
    `${backend}/store/products?handle=natural-weave-floor-mat&limit=1`,
    { headers },
  )
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as {
    products: { variants?: { id: string }[] }[]
  }
  const id = body.products[0]?.variants?.[0]?.id
  expect(id).toBeTruthy()
  return id as string
}

async function cartWithLine(
  request: APIRequestContext,
  quantity: number,
): Promise<{ cartId: string; totalPaise: number }> {
  const create = await request.post(`${backend}/store/tkm/carts`, { headers, data: {} })
  expect(create.status()).toBe(201)
  const { cart } = (await create.json()) as { cart: { id: string } }

  const add = await request.post(`${backend}/store/tkm/carts/${cart.id}/lines`, {
    headers,
    data: { variantId: await variantId(request), quantity },
  })
  expect(add.status()).toBe(201)
  const updated = (await add.json()) as { cart: { subtotalPaise: number } }
  return { cartId: cart.id, totalPaise: updated.cart.subtotalPaise }
}

async function checkout(
  request: APIRequestContext,
  cartId: string,
  paymentMethod: 'cod' | 'upi',
  idempotencyKey: string,
) {
  return request.post(`${backend}/store/tkm/checkout`, {
    headers,
    data: {
      cartId,
      address,
      paymentMethod,
      turnstileToken: 'test-key-always-passes',
      idempotencyKey,
    },
  })
}

test('the same idempotency key returns the same order instead of a duplicate', async ({
  request,
}) => {
  const { cartId } = await cartWithLine(request, 1)
  const key = crypto.randomUUID()

  const first = await checkout(request, cartId, 'cod', key)
  expect(first.status()).toBe(201)
  const firstBody = (await first.json()) as { order: { id: string } }

  const replay = await checkout(request, cartId, 'cod', key)
  expect(replay.status()).toBe(200)
  const replayBody = (await replay.json()) as { order: { id: string } }

  expect(replayBody.order.id).toBe(firstBody.order.id)
})

test('cash on delivery above the ceiling is refused with a UPI suggestion', async ({ request }) => {
  const { cartId } = await cartWithLine(request, 5)
  const response = await checkout(request, cartId, 'cod', crypto.randomUUID())

  expect(response.status()).toBe(422)
  const body = (await response.json()) as { error: string }
  expect(body.error).toMatch(/Cash on delivery is available for orders up to/)
  expect(body.error).toMatch(/UPI/)
})

test('one UTR cannot be reused on a second order', async ({ request }) => {
  const utr = String(Date.now()).slice(-12)

  const firstCart = await cartWithLine(request, 1)
  const firstOrder = await checkout(request, firstCart.cartId, 'upi', crypto.randomUUID())
  expect(firstOrder.status()).toBe(201)
  const first = (await firstOrder.json()) as { order: { id: string; token: string } }

  const secondCart = await cartWithLine(request, 1)
  const secondOrder = await checkout(request, secondCart.cartId, 'upi', crypto.randomUUID())
  expect(secondOrder.status()).toBe(201)
  const second = (await secondOrder.json()) as { order: { id: string; token: string } }

  const submit = (orderId: string, token: string) =>
    request.post(`${backend}/store/tkm/orders/${orderId}/upi-proof`, {
      headers,
      data: { token, utr, turnstileToken: 'test-key-always-passes' },
    })

  const one = await submit(first.order.id, first.order.token)
  expect(one.status()).toBe(201)

  const two = await submit(second.order.id, second.order.token)
  expect(two.status()).toBe(409)
  const body = (await two.json()) as { error: string }
  expect(body.error).toMatch(/already been submitted/)
})

test('an order token cannot be swapped for another order id', async ({ request }) => {
  const { cartId } = await cartWithLine(request, 1)
  const created = await checkout(request, cartId, 'cod', crypto.randomUUID())
  const { order } = (await created.json()) as { order: { id: string; token: string } }

  const wrongId = order.id.slice(0, -1) + (order.id.endsWith('A') ? 'B' : 'A')
  const response = await request.get(
    `${backend}/store/tkm/orders/${wrongId}?token=${encodeURIComponent(order.token)}`,
    { headers },
  )
  expect(response.status()).toBe(404)
})
