'use client'

import { useActionState, useState } from 'react'
import type { ReactElement } from 'react'
import { formatINR } from '@tkm/shared'
import { submitUpiProofAction, type UpiProofState } from '@/app/order/[id]/actions'
import { TurnstileWidget } from '@/components/turnstile'
import { Button } from '@/components/ui/button'
import { errorTextClasses, helpClasses, inputClasses, labelClasses } from '@/components/ui/field'

interface UpiPaymentPanelProps {
  orderId: string
  token: string
  csrfToken: string
  siteKey: string
  amountPaise: number
  vpa: string
  payeeName: string
  qrDataUrl: string
  rejectionReason?: string | null
}

const initialState: UpiProofState = { error: null, submitted: false }

export function UpiPaymentPanel({
  orderId,
  token,
  csrfToken,
  siteKey,
  amountPaise,
  vpa,
  payeeName,
  qrDataUrl,
  rejectionReason,
}: UpiPaymentPanelProps): ReactElement {
  const [state, formAction, pending] = useActionState(submitUpiProofAction, initialState)
  const [copied, setCopied] = useState(false)

  // A successful Server Action makes Next re-render this route from the server,
  // so the page above updates to "Payment reference received" on its own. This
  // local success state is the instant fallback for the moment before that.

  async function copyVpa(): Promise<void> {
    try {
      await navigator.clipboard.writeText(vpa)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2_000)
    } catch {
      setCopied(false)
    }
  }

  if (state.submitted) {
    return (
      <section
        aria-labelledby="upi-heading"
        className="mt-8 rounded-card border border-sand bg-white p-5 sm:p-6"
      >
        <h2 id="upi-heading" className="text-xl font-semibold text-navy">
          Payment reference saved
        </h2>
        <p role="status" className="mt-3 text-sm font-semibold text-navy">
          Your payment reference is saved. We will confirm it against our bank statement.
        </p>
        <p className="mt-2 text-sm text-ink-muted">
          Your order status is refreshing. You can bookmark this page.
        </p>
      </section>
    )
  }

  return (
    <section
      aria-labelledby="upi-heading"
      className="mt-8 rounded-card border border-sand bg-white p-5 sm:p-6"
    >
      <h2 id="upi-heading" className="text-xl font-semibold text-navy">
        Pay {formatINR(amountPaise)} by UPI
      </h2>

      {rejectionReason && (
        <p role="alert" className={`mt-3 ${errorTextClasses}`}>
          The earlier reference was not matched: {rejectionReason}. Please pay again and submit the
          new reference.
        </p>
      )}

      <div className="mt-4 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-start">
        <div className="rounded-md border border-sand bg-white p-2">
          {/* The QR is generated on this server from the order amount. No request
              leaves the browser to build it, and it carries the exact total. */}
          <img
            src={qrDataUrl}
            alt={`UPI QR code to pay ${formatINR(amountPaise)} to ${payeeName}`}
            width={220}
            height={220}
            className="h-[220px] w-[220px]"
          />
        </div>

        <div className="text-sm text-navy">
          <p>
            <span className="font-semibold">Payee:</span> {payeeName}
          </p>
          <p className="mt-1">
            <span className="font-semibold">UPI ID:</span>{' '}
            <span className="select-all font-mono">{vpa}</span>
          </p>
          <p className="mt-1">
            <span className="font-semibold">Amount:</span> {formatINR(amountPaise)}
          </p>
          <div className="mt-3">
            <Button type="button" variant="secondary" size="sm" onClick={copyVpa}>
              {copied ? 'UPI ID copied' : 'Copy UPI ID'}
            </Button>
          </div>
          <p className={`mt-3 ${helpClasses}`}>
            Open any UPI app, scan this code or pay to the UPI ID, then enter the 12-digit reference
            below. Pay the exact amount shown.
          </p>
        </div>
      </div>

      <form action={formAction} className="mt-6 space-y-4 border-t border-sand pt-5">
        <input type="hidden" name="csrf" value={csrfToken} />
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="token" value={token} />

        {state.error && (
          <p role="alert" className={`rounded-md border border-orange-ink/40 bg-white p-3 ${errorTextClasses}`}>
            {state.error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="utr" className={labelClasses}>
              12-digit UPI reference (UTR)
            </label>
            <input
              id="utr"
              name="utr"
              inputMode="numeric"
              autoComplete="off"
              required
              minLength={12}
              maxLength={12}
              pattern="[0-9]{12}"
              className={inputClasses}
            />
            <p className={helpClasses}>
              In your UPI app, open the payment and copy the reference number. It is 12 digits.
            </p>
          </div>
          <div>
            <label htmlFor="payerNote" className={labelClasses}>
              Note for the shop (optional)
            </label>
            <input
              id="payerNote"
              name="payerNote"
              maxLength={120}
              className={inputClasses}
              placeholder="Your name, if it differs from the order"
            />
          </div>
        </div>

        <TurnstileWidget siteKey={siteKey} />

        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Sending…' : 'I have paid'}
        </Button>
        <p className={helpClasses}>
          We check the reference against our bank statement, usually within one working day. Your mat
          is dispatched after the payment is confirmed.
        </p>
      </form>
    </section>
  )
}
