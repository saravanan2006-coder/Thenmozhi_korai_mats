import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { formatINR } from '@tkm/shared'
import { removeLineAction, updateLineAction } from '@/app/cart/actions'
import { ProductImage } from '@/components/product-image'
import { Button, ButtonLink, buttonClasses } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { errorTextClasses, inputClasses, labelClasses } from '@/components/ui/field'
import { getCsrfToken, getCurrentCart } from '@/lib/cart-session'

export const metadata: Metadata = {
  title: 'Your cart',
  description: 'Review the korai mats in your cart before checkout.',
  robots: { index: false, follow: false },
}

const QUANTITIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<ReactElement> {
  const params = await searchParams
  const error = typeof params.cartError === 'string' ? params.cartError : null
  const cart = await getCurrentCart()
  const csrfToken = await getCsrfToken()

  if (!cart || cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-navy">Your cart is empty</h1>
        <p className="mt-3 text-ink-muted">
          Choose a mat in a standard size, or price one in your own measurements.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/shop">Browse mats</ButtonLink>
          <ButtonLink href="/custom-size" variant="secondary">
            Price a custom size
          </ButtonLink>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold text-navy sm:text-4xl">Your cart</h1>
      <p className="mt-2 text-sm text-ink-muted">
        {cart.itemCount} {cart.itemCount === 1 ? 'mat' : 'mats'}. Prices and availability are
        confirmed by the shop when you place the order.
      </p>

      {error && (
        <p role="alert" className={`mt-6 rounded-md border border-orange-ink/40 bg-white p-4 ${errorTextClasses}`}>
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <section aria-label="Items in your cart" className="space-y-4">
          {cart.lines.map((line) => (
            <Card key={line.id}>
              <CardBody className="grid gap-4 sm:grid-cols-[7rem_1fr]">
                <ProductImage
                  src={line.thumbnail}
                  alt={line.subtitle ? `${line.title}, ${line.subtitle}` : line.title}
                  sizes="112px"
                />

                <div>
                  <h2 className="text-lg font-semibold text-navy">{line.title}</h2>
                  {line.subtitle && <p className="mt-1 text-sm text-ink-muted">{line.subtitle}</p>}
                  {line.customSize && (
                    <p className="mt-1 text-sm text-ink-muted">
                      Custom size: {line.customSize.widthCm} × {line.customSize.lengthCm} cm
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                    <form action={updateLineAction} className="flex items-end gap-2">
                      <input type="hidden" name="csrf" value={csrfToken} />
                      <input type="hidden" name="lineId" value={line.id} />
                      <div>
                        <label htmlFor={`qty-${line.id}`} className={labelClasses}>
                          Quantity
                        </label>
                        <select
                          id={`qty-${line.id}`}
                          name="quantity"
                          defaultValue={line.quantity}
                          className={`${inputClasses} w-24`}
                        >
                          {QUANTITIES.map((quantity) => (
                            <option key={quantity} value={quantity}>
                              {quantity}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Button type="submit" variant="secondary" size="sm">
                        Update
                      </Button>
                    </form>

                    <form action={removeLineAction}>
                      <input type="hidden" name="csrf" value={csrfToken} />
                      <input type="hidden" name="lineId" value={line.id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Remove
                      </Button>
                    </form>
                  </div>

                  <p className="mt-3 text-sm text-navy">
                    {formatINR(line.unitPricePaise)} each
                    <span className="mx-2 text-ink-muted">·</span>
                    <span className="font-semibold">{formatINR(line.lineTotalPaise)}</span>
                  </p>
                </div>
              </CardBody>
            </Card>
          ))}

          <p className="text-sm text-ink-muted">
            Need a different size?{' '}
            <Link href="/custom-size" className="font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4">
              Price a custom size
            </Link>
            .
          </p>
        </section>

        <aside aria-label="Order summary" className="rounded-card border border-sand bg-cream p-5">
          <h2 className="text-lg font-semibold text-navy">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Merchandise</dt>
              <dd className="font-semibold text-navy">{formatINR(cart.subtotalPaise)}</dd>
            </div>
            {cart.discountPaise > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Discount</dt>
                <dd className="font-semibold text-navy">− {formatINR(cart.discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Delivery</dt>
              <dd className="font-semibold text-navy">Calculated from your pincode</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-sand pt-2">
              <dt className="font-semibold text-navy">Before delivery</dt>
              <dd className="text-base font-bold text-navy">
                {formatINR(cart.subtotalPaise - cart.discountPaise)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-ink-muted">
            The delivery fee is added and shown before you pay. No tax line is added.
          </p>
          <div className="mt-5">
            {/* A full page load, not a client-side Link. The checkout page needs
                the document CSP that allows the Turnstile frame; a client-side
                navigation would keep the stricter CSP of the page we came from
                and the real bot check could not load. */}
            <a href="/checkout" className={buttonClasses('primary', 'lg', 'w-full')}>
              Continue to checkout
            </a>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Pay by UPI or cash on delivery. We never ask for card details.
          </p>
        </aside>
      </div>
    </div>
  )
}
