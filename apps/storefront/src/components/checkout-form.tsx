'use client'

import { useActionState, useState } from 'react'
import type { ReactElement } from 'react'
import { INDIAN_STATES, formatINR } from '@tkm/shared'
import {
  placeOrderAction,
  quoteDeliveryAction,
  type PlaceOrderState,
  type QuoteState,
} from '@/app/checkout/actions'
import { TurnstileWidget } from '@/components/turnstile'
import { Button } from '@/components/ui/button'
import { errorTextClasses, helpClasses, inputClasses, labelClasses } from '@/components/ui/field'

interface CheckoutFormProps {
  csrfToken: string
  siteKey: string
  idempotencyKey: string
  subtotalPaise: number
  discountPaise: number
  initialError?: string | null
}

const initialState: PlaceOrderState = { error: null }

function Field({
  name,
  label,
  type = 'text',
  autoComplete,
  required = true,
  minLength,
  maxLength,
  inputMode,
  help,
  defaultValue,
}: {
  name: string
  label: string
  type?: string
  autoComplete?: string
  required?: boolean
  minLength?: number
  maxLength?: number
  inputMode?: 'text' | 'numeric' | 'tel' | 'email'
  help?: string
  defaultValue?: string
}): ReactElement {
  return (
    <div>
      <label htmlFor={name} className={labelClasses}>
        {label}
        {required ? '' : ' (optional)'}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        className={inputClasses}
      />
      {help && <p className={helpClasses}>{help}</p>}
    </div>
  )
}

export function CheckoutForm({
  csrfToken,
  siteKey,
  idempotencyKey,
  subtotalPaise,
  discountPaise,
  initialError,
}: CheckoutFormProps): ReactElement {
  const [state, formAction, pending] = useActionState(placeOrderAction, {
    ...initialState,
    error: initialError ?? null,
  })
  const [pincode, setPincode] = useState('')
  const [quote, setQuote] = useState<QuoteState | null>(null)
  const [checking, setChecking] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cod'>('upi')

  async function checkDelivery(): Promise<void> {
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      setQuote({ ok: false, error: 'Enter the 6-digit pincode for delivery.' })
      return
    }
    setChecking(true)
    const data = new FormData()
    data.set('csrf', csrfToken)
    data.set('pincode', pincode)
    try {
      const next = await quoteDeliveryAction(data)
      setQuote(next)
      // If a zone change made COD unavailable, never leave a now-hidden method
      // selected. The server refuses it anyway; this keeps the form honest.
      if (
        paymentMethod === 'cod' &&
        !(next.ok && next.quote?.serviceable && next.quote.codAvailable === true)
      ) {
        setPaymentMethod('upi')
      }
    } finally {
      setChecking(false)
    }
  }

  const delivery =
    quote?.ok && quote.quote?.serviceable && typeof quote.quote.shippingPaise === 'number'
      ? quote.quote.shippingPaise
      : null
  const previewTotal = subtotalPaise - discountPaise + (delivery ?? 0)
  // COD is off for courier delivery at launch. The radio only appears when the
  // zone's admin data says the shop can collect cash there.
  const codAvailable =
    quote?.ok === true && quote.quote?.serviceable === true && quote.quote.codAvailable === true

  return (
    <form action={formAction} className="space-y-8" noValidate={false}>
      <input type="hidden" name="csrf" value={csrfToken} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      {state.error && (
        <p role="alert" className="rounded-md border border-orange-ink/40 bg-white p-4 text-sm font-semibold text-orange-ink">
          {state.error}
        </p>
      )}

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-navy">Delivery address</legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="fullName" label="Full name" autoComplete="name" minLength={2} maxLength={80} />
          <Field
            name="phone"
            label="Mobile number"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            minLength={10}
            maxLength={16}
            help="Used only for delivery questions."
          />
        </div>

        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          help="We send the order confirmation and payment confirmation here."
        />

        <Field
          name="line1"
          label="Address"
          autoComplete="address-line1"
          minLength={4}
          maxLength={160}
          help="House or door number, street and area."
        />
        <Field
          name="line2"
          label="Address line 2"
          autoComplete="address-line2"
          required={false}
          maxLength={160}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="landmark"
            label="Landmark"
            required={false}
            maxLength={120}
            help="Helps the delivery person find you."
          />
          <Field name="city" label="City or town" autoComplete="address-level2" minLength={2} maxLength={80} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="state" className={labelClasses}>
              State
            </label>
            <select id="state" name="state" required autoComplete="address-level1" className={inputClasses}>
              <option value="">Choose a state</option>
              {INDIAN_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pincode" className={labelClasses}>
              Pincode
            </label>
            <div className="flex gap-2">
              <input
                id="pincode"
                name="pincode"
                inputMode="numeric"
                autoComplete="postal-code"
                required
                minLength={6}
                maxLength={6}
                value={pincode}
                onChange={(event) => setPincode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className={inputClasses}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={checkDelivery}
                disabled={checking}
                className="mt-1.5 shrink-0"
              >
                {checking ? 'Checking…' : 'Check delivery'}
              </Button>
            </div>
            <p className={helpClasses}>We deliver across India where our courier reaches.</p>
          </div>
        </div>

        <fieldset>
          <legend className={labelClasses}>Address type</legend>
          <div className="mt-2 flex gap-6 text-sm text-navy">
            <label className="flex items-center gap-2">
              <input type="radio" name="addressType" value="home" defaultChecked />
              Home
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="addressType" value="work" />
              Work
            </label>
          </div>
        </fieldset>
      </fieldset>

      <div aria-live="polite" className="rounded-card border border-sand bg-white p-4">
        {!quote && <p className="text-sm text-ink-muted">Check your pincode to see the delivery fee and date.</p>}
        {quote && !quote.ok && <p className={errorTextClasses}>{quote.error}</p>}
        {quote?.ok && quote.quote && !quote.quote.serviceable && (
          <p className={errorTextClasses}>
            {quote.quote.message ?? 'We do not deliver to this pincode yet.'}
          </p>
        )}
        {quote?.ok && quote.quote?.serviceable && (
          <div className="space-y-1 text-sm text-navy">
            <p className="font-semibold">
              Delivery to {quote.quote.zoneName}: {formatINR(quote.quote.shippingPaise ?? 0)}
              {quote.quote.qualifiesForFree ? ' (free on this order)' : ''}
            </p>
            <p className="text-ink-muted">
              Usually {quote.quote.etaMinDays}–{quote.quote.etaMaxDays} working days after dispatch.
            </p>
            {quote.quote.freeShippingThresholdPaise ? (
              <p className="text-ink-muted">
                Delivery is free on merchandise of {formatINR(quote.quote.freeShippingThresholdPaise)} or more.
              </p>
            ) : null}
          </div>
        )}
      </div>

      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold text-navy">Payment</legend>

        <label className="flex cursor-pointer gap-3 rounded-card border border-sand bg-white p-4">
          <input
            type="radio"
            name="paymentMethod"
            value="upi"
            checked={paymentMethod === 'upi'}
            onChange={() => setPaymentMethod('upi')}
            className="mt-1"
          />
          <span>
            <span className="block font-semibold text-navy">UPI</span>
            <span className="mt-0.5 block text-sm text-ink-muted">
              Pay from any UPI app, then enter the 12-digit reference. We check it against our bank
              statement and confirm by email.
            </span>
          </span>
        </label>

        {codAvailable && (
          <label className="flex cursor-pointer gap-3 rounded-card border border-sand bg-white p-4">
            <input
              type="radio"
              name="paymentMethod"
              value="cod"
              checked={paymentMethod === 'cod'}
              onChange={() => setPaymentMethod('cod')}
              className="mt-1"
            />
            <span>
              <span className="block font-semibold text-navy">Cash on delivery</span>
              <span className="mt-0.5 block text-sm text-ink-muted">
                Pay the delivery person in cash when your mat arrives.
                {quote?.ok && quote.quote?.codMaxPaise
                  ? ` Available up to ${formatINR(quote.quote.codMaxPaise)} per order.`
                  : ''}
              </span>
            </span>
          </label>
        )}

        {!codAvailable && (
          <p className="text-sm text-ink-muted">
            We accept UPI for every order. Cash on delivery is not available because mats are
            delivered by courier.
          </p>
        )}

        <p className="text-sm text-ink-muted">
          We never ask for card, CVV, PIN or OTP details. A UPI payment is made in your own app.
        </p>
      </fieldset>

      <div className="space-y-2">
        <TurnstileWidget siteKey={siteKey} />
        <p className={helpClasses}>
          The verification may load from Cloudflare. It is used only to stop automated orders.
        </p>
      </div>

      <div className="rounded-card border border-sand bg-cream p-4">
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Merchandise</dt>
            <dd className="font-semibold text-navy">{formatINR(subtotalPaise)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Delivery</dt>
            <dd className="font-semibold text-navy">
              {delivery === null ? 'Calculated from your pincode' : formatINR(delivery)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-sand pt-2">
            <dt className="font-semibold text-navy">
              {delivery === null ? 'Estimated total' : 'Total'}
            </dt>
            <dd className="text-base font-bold text-navy">{formatINR(previewTotal)}</dd>
          </div>
        </dl>
        {delivery === null && (
          <p className={helpClasses}>
            The exact total is shown after the delivery fee is added on the server.
          </p>
        )}
      </div>

      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? 'Placing your order…' : 'Place order'}
      </Button>
      <p className={helpClasses}>
        By placing the order you confirm the address above. You can email the shop to correct it
        before dispatch.
      </p>
    </form>
  )
}
