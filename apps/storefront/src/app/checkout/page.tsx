import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { ReactElement } from 'react'
import { formatINR } from '@tkm/shared'
import { CheckoutForm } from '@/components/checkout-form'
import { TurnstileScript } from '@/components/turnstile'
import { getCsrfToken, getCurrentCart } from '@/lib/cart-session'
import { publicEnv } from '@/lib/env'

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Enter your delivery address, pay by UPI or choose cash on delivery.',
  robots: { index: false, follow: false },
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<ReactElement> {
  const params = await searchParams
  const cart = await getCurrentCart()
  if (!cart || cart.lines.length === 0) redirect('/cart')

  const csrfToken = await getCsrfToken()
  const nonce = (await headers()).get('x-nonce') ?? ''
  const initialError = typeof params.checkoutError === 'string' ? params.checkoutError : null

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <TurnstileScript nonce={nonce} />

      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <Link href="/cart" className="font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4">
          Your cart
        </Link>
        <span className="mx-2">/</span>
        <span aria-current="page">Checkout</span>
      </nav>

      <h1 className="mt-4 text-3xl font-bold text-navy sm:text-4xl">Checkout</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-muted">
        We deliver across India. Enter your address, check the delivery fee, then pay by UPI or
        choose cash on delivery.
      </p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <section aria-label="Delivery and payment">
          <CheckoutForm
            csrfToken={csrfToken}
            siteKey={publicEnv.turnstileSiteKey}
            idempotencyKey={crypto.randomUUID()}
            subtotalPaise={cart.subtotalPaise}
            discountPaise={cart.discountPaise}
            initialError={initialError}
          />
        </section>

        <aside aria-label="Order summary" className="rounded-card border border-sand bg-cream p-5">
          <h2 className="text-lg font-semibold text-navy">Your order</h2>
          <ul className="mt-4 space-y-3 border-b border-sand pb-4 text-sm">
            {cart.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-4">
                <span>
                  <span className="font-semibold text-navy">{line.title}</span>
                  {line.subtitle && <span className="block text-xs text-ink-muted">{line.subtitle}</span>}
                  {line.customSize && (
                    <span className="block text-xs text-ink-muted">
                      Custom {line.customSize.widthCm} × {line.customSize.lengthCm} cm
                    </span>
                  )}
                  <span className="block text-xs text-ink-muted">Quantity {line.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold text-navy">{formatINR(line.lineTotalPaise)}</span>
              </li>
            ))}
          </ul>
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
              <dd className="font-semibold text-navy">Added from your pincode</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-ink-muted">
            The final amount is recomputed on the server. No tax line is added.
          </p>
        </aside>
      </div>
    </div>
  )
}
