import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactElement } from 'react'
import QRCode from 'qrcode'
import { formatINR } from '@tkm/shared'
import { TurnstileScript } from '@/components/turnstile'
import { UpiPaymentPanel } from '@/components/upi-payment-panel'
import { ButtonLink } from '@/components/ui/button'
import { getCsrfToken } from '@/lib/cart-session'
import { publicEnv } from '@/lib/env'
import { getOrder } from '@/lib/tkm-api'

export const metadata: Metadata = {
  title: 'Your order',
  description: 'Your order status, payment details and delivery progress.',
  robots: { index: false, follow: false },
}

const PAYMENT_LABELS: Record<string, string> = {
  awaiting: 'Awaiting payment',
  awaiting_verification: 'Payment reference received',
  captured: 'Paid',
  partially_captured: 'Partly paid',
  refunded: 'Refunded',
  canceled: 'Cancelled',
}

const FULFILMENT_LABELS: Record<string, string> = {
  not_fulfilled: 'Not dispatched yet',
  partially_fulfilled: 'Partly dispatched',
  fulfilled: 'Dispatched',
  partially_shipped: 'Partly shipped',
  shipped: 'Shipped',
  delivered: 'Delivered',
  canceled: 'Cancelled',
  returned: 'Returned',
}

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function OrderPage({ params, searchParams }: PageProps): Promise<ReactElement> {
  const { id } = await params
  const query = await searchParams
  const token = typeof query.token === 'string' ? query.token : ''

  if (!token) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-bold text-navy">This order link is incomplete</h1>
        <p className="mt-3 text-ink-muted">
          Your order link includes a private code. Open the link from your confirmation email, or
          use the link you saved after checkout. For privacy we cannot show an order without it.
        </p>
        <div className="mt-6">
          <ButtonLink href="/shop" variant="secondary">
            Back to all mats
          </ButtonLink>
        </div>
      </div>
    )
  }

  const view = await getOrder(id, token)
  if (!view) notFound()

  const { order, upi } = view
  const csrfToken = await getCsrfToken()
  const nonce = (await headers()).get('x-nonce') ?? ''

  const paidByUpi = order.paymentMethod === 'upi'
  const upiVerified = upi?.status === 'verified'
  const upiAwaiting = upi?.status === 'awaiting_verification'
  const upiRejected = upi?.status === 'rejected'
  const canSubmitProof =
    paidByUpi && !upiVerified && !upiAwaiting && !!upi?.vpa && order.paymentStatus !== 'captured'

  let qrDataUrl = ''
  if (canSubmitProof && upi?.vpa) {
    const upiUri = `upi://pay?pa=${encodeURIComponent(upi.vpa)}&pn=${encodeURIComponent(
      upi.payeeName,
    )}&am=${(order.totalPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(
      `Order ${order.displayId ?? order.id}`,
    )}`
    qrDataUrl = await QRCode.toDataURL(upiUri, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <TurnstileScript nonce={nonce} />

      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <Link href="/" className="font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4">
          Home
        </Link>
        <span className="mx-2">/</span>
        <span aria-current="page">Order</span>
      </nav>

      <h1 className="mt-4 text-3xl font-bold text-navy sm:text-4xl">
        {order.displayId ? `Order #${order.displayId}` : 'Your order'}
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        Placed {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : 'just now'}.
        Keep this link private: it is the only way to see this order as a guest.
      </p>

      {(upiAwaiting || query.proof === 'submitted') && (
        <p role="status" className="mt-6 rounded-md border border-sand bg-cream p-4 text-sm font-semibold text-navy">
          Your payment reference is saved. We will confirm it against our bank statement.
        </p>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <div className="rounded-card border border-sand bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Payment</p>
          <p className="mt-1 font-semibold text-navy">
            {upiVerified
              ? 'Paid'
              : upiAwaiting
                ? 'Payment reference received'
                : PAYMENT_LABELS[order.paymentStatus] ?? order.paymentStatus}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {/* COD is disabled for new orders (courier delivery). If an older order
                ever has that method recorded, label it truthfully. */}
            {order.paymentMethod === 'cod'
              ? 'Cash on delivery'
              : order.paymentMethod === 'upi'
                ? 'UPI'
                : '—'}
          </p>
        </div>
        <div className="rounded-card border border-sand bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Delivery</p>
          <p className="mt-1 font-semibold text-navy">
            {FULFILMENT_LABELS[order.fulfillmentStatus] ?? order.fulfillmentStatus}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {order.shippingMethod ? order.shippingMethod.name : 'Delivery method not set'}
          </p>
        </div>
        <div className="rounded-card border border-sand bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total</p>
          <p className="mt-1 font-semibold text-navy">{formatINR(order.totalPaise)}</p>
          <p className="mt-1 text-xs text-ink-muted">Delivery {formatINR(order.shippingPaise)}</p>
        </div>
      </div>

      {paidByUpi && upiVerified && (
        <p role="status" className="mt-6 rounded-md border border-sand bg-cream p-4 text-sm font-semibold text-navy">
          Your UPI payment is confirmed. Your mat will be dispatched and the tracking details will
          appear below.
        </p>
      )}

      {paidByUpi && upiAwaiting && !upiVerified && (
        <p role="status" className="mt-6 rounded-md border border-sand bg-cream p-4 text-sm text-navy">
          We have your reference{upi?.utr ? ` (${upi.utr})` : ''}. We check it against our bank
          statement, usually within one working day. Nothing else is needed from you.
        </p>
      )}

      {canSubmitProof && upi?.vpa && qrDataUrl && (
        <UpiPaymentPanel
          orderId={order.id}
          token={token}
          csrfToken={csrfToken}
          siteKey={publicEnv.turnstileSiteKey}
          amountPaise={order.totalPaise}
          vpa={upi.vpa}
          payeeName={upi.payeeName}
          qrDataUrl={qrDataUrl}
          rejectionReason={upiRejected ? upi?.rejectionReason : null}
        />
      )}

      {paidByUpi && !upi?.vpa && (
        <p role="alert" className="mt-6 rounded-md border border-orange-ink/40 bg-white p-4 text-sm text-orange-ink">
          UPI details are not configured for this shop. Please contact us with your order number
          before paying.
        </p>
      )}

      <section aria-labelledby="items-heading" className="mt-8">
        <h2 id="items-heading" className="text-xl font-semibold text-navy">
          Items
        </h2>
        <ul className="mt-3 divide-y divide-sand rounded-card border border-sand bg-white">
          {order.lines.map((line) => (
            <li key={line.id} className="flex flex-wrap justify-between gap-3 p-4">
              <div>
                <p className="font-semibold text-navy">{line.title}</p>
                {line.subtitle && <p className="text-sm text-ink-muted">{line.subtitle}</p>}
                {line.customSize && (
                  <p className="text-sm text-ink-muted">
                    Custom size: {line.customSize.widthCm} × {line.customSize.lengthCm} cm
                  </p>
                )}
                <p className="text-sm text-ink-muted">Quantity {line.quantity}</p>
              </div>
              <p className="font-semibold text-navy">{formatINR(line.lineTotalPaise)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="summary-heading" className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 id="summary-heading" className="text-xl font-semibold text-navy">
            Delivery address
          </h2>
          {order.shippingAddress ? (
            <address className="mt-2 not-italic text-sm text-ink-muted">
              {[order.shippingAddress.first_name, order.shippingAddress.last_name]
                .filter(Boolean)
                .join(' ')}
              <br />
              {String(order.shippingAddress.address_1 ?? '')}
              {order.shippingAddress.address_2 ? (
                <>
                  <br />
                  {String(order.shippingAddress.address_2)}
                </>
              ) : null}
              <br />
              {[order.shippingAddress.city, order.shippingAddress.province]
                .filter(Boolean)
                .join(', ')}{' '}
              {String(order.shippingAddress.postal_code ?? '')}
              <br />
              {order.shippingAddress.phone ? `Phone ${String(order.shippingAddress.phone)}` : null}
            </address>
          ) : (
            <p className="mt-2 text-sm text-ink-muted">No address on this order.</p>
          )}
        </div>

        <div>
          <h2 className="text-xl font-semibold text-navy">Summary</h2>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Merchandise</dt>
              <dd className="font-semibold text-navy">{formatINR(order.subtotalPaise)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Delivery</dt>
              <dd className="font-semibold text-navy">{formatINR(order.shippingPaise)}</dd>
            </div>
            {order.discountPaise > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Discount</dt>
                <dd className="font-semibold text-navy">− {formatINR(order.discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-sand pt-2">
              <dt className="font-semibold text-navy">Total</dt>
              <dd className="text-base font-bold text-navy">{formatINR(order.totalPaise)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-ink-muted">No tax line is added.</p>
        </div>
      </section>

      <section aria-labelledby="tracking-heading" className="mt-8 rounded-card border border-sand bg-white p-5">
        <h2 id="tracking-heading" className="text-xl font-semibold text-navy">
          Tracking
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          {order.fulfillmentStatus === 'fulfilled' || order.fulfillmentStatus === 'shipped'
            ? 'Your order is on its way. The courier tracking number appears here once the shop adds it.'
            : 'Tracking details appear here after the shop dispatches your mat. You will also get an email.'}
        </p>
        {order.email && (
          <p className="mt-2 text-xs text-ink-muted">Updates go to {order.email}.</p>
        )}
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/shop" variant="secondary">
          Continue shopping
        </ButtonLink>
        <ButtonLink href="/size-guide" variant="ghost">
          Size guide
        </ButtonLink>
      </div>
    </div>
  )
}
