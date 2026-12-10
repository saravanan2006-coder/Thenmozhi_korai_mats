import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactElement } from 'react'
import {
  DEFAULT_CUSTOM_SIZE_LIMITS,
  areaSqFt,
  formatDimensionsCm,
  formatINR,
  quoteCustomSize,
  type CustomSizeQuote,
} from '@tkm/shared'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { errorTextClasses, inputClasses, labelClasses, helpClasses } from '@/components/ui/field'
import { SITE_COPY } from '@/content/site'
import { parseCustomSizeQuery } from '@/lib/custom-size-input'
import { getPublicSettings, type PublicSettings } from '@/lib/medusa'
import { listSizeSuggestions, type SizeSuggestion } from '@/lib/sizes'

export const metadata: Metadata = {
  title: 'Custom size',
  description:
    'Price a korai mat in your own measurements. Enter width and length in centimetres and see the price before you order.',
  alternates: { canonical: '/custom-size' },
}

export default async function CustomSizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<ReactElement> {
  const params = await searchParams

  let settings: PublicSettings | null = null
  let settingsUnavailable = false
  try {
    settings = await getPublicSettings()
  } catch (error) {
    console.error('Custom size page could not load settings', error)
    settingsUnavailable = true
  }

  let sizes: SizeSuggestion[] = []
  try {
    sizes = await listSizeSuggestions()
  } catch (error) {
    // Reference data only: the calculator still works without it.
    console.error('Custom size page could not load size suggestions', error)
  }

  const limits = {
    ...DEFAULT_CUSTOM_SIZE_LIMITS,
    maxAreaSqFt:
      settings?.custom_size_max_area_sqft ?? DEFAULT_CUSTOM_SIZE_LIMITS.maxAreaSqFt,
  }
  const ratePaisePerSqFt = settings?.custom_size_rate_paise_per_sqft ?? null
  const input = parseCustomSizeQuery(params, limits)

  let quote: CustomSizeQuote | null = null
  let quoteError = input.error ?? null

  if (input.widthCm !== undefined && input.lengthCm !== undefined) {
    try {
      quote = quoteCustomSize({
        widthCm: input.widthCm,
        lengthCm: input.lengthCm,
        ratePaisePerSqFt: ratePaisePerSqFt ?? 0,
        limits,
      })
    } catch (error) {
      quoteError = error instanceof Error ? error.message : 'That size cannot be quoted.'
    }
  }

  const examples = sizes.slice(0, 3)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-start">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">
            Custom size
          </p>
          <h1 className="mt-3 text-3xl font-bold text-navy sm:text-4xl">
            Your measurements, priced before you order.
          </h1>
          <p className="mt-3 max-w-xl text-ink-muted">{SITE_COPY.customSizeNote}</p>

          <form
            action="/custom-size"
            method="get"
            aria-label="Calculate a custom size price"
            className="mt-8 rounded-card border border-sand bg-white p-5 shadow-card sm:p-6"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="width" className={labelClasses}>
                  Width (cm)
                </label>
                <input
                  id="width"
                  name="width"
                  type="number"
                  inputMode="numeric"
                  min={limits.minWidthCm}
                  max={limits.maxWidthCm}
                  step={1}
                  defaultValue={input.widthCm ?? ''}
                  className={inputClasses}
                  aria-describedby="size-limits"
                />
              </div>
              <div>
                <label htmlFor="length" className={labelClasses}>
                  Length (cm)
                </label>
                <input
                  id="length"
                  name="length"
                  type="number"
                  inputMode="numeric"
                  min={limits.minLengthCm}
                  max={limits.maxLengthCm}
                  step={1}
                  defaultValue={input.lengthCm ?? ''}
                  className={inputClasses}
                  aria-describedby="size-limits"
                />
              </div>
            </div>

            <p id="size-limits" className={helpClasses}>
              Whole centimetres. Width {limits.minWidthCm}–{limits.maxWidthCm} cm, length{' '}
              {limits.minLengthCm}–{limits.maxLengthCm} cm, up to {limits.maxAreaSqFt} sq ft.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button type="submit">Calculate price</Button>
              {examples.map((size) => (
                <Link
                  key={size.label}
                  href={`/custom-size?width=${size.widthCm}&length=${size.lengthCm}`}
                  className="text-sm font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4"
                >
                  {size.label}
                </Link>
              ))}
            </div>

            {ratePaisePerSqFt !== null && ratePaisePerSqFt > 0 && (
              <p className="mt-5 border-t border-sand pt-4 text-sm text-ink-muted">
                Current rate: <strong className="font-semibold text-navy">
                  {formatINR(ratePaisePerSqFt)} per square foot
                </strong>
                . The rate is set in the admin dashboard, not in the page.
              </p>
            )}
          </form>

          {settingsUnavailable && (
            <p role="alert" className={`mt-5 ${errorTextClasses}`}>
              Custom-size pricing is temporarily unavailable. Please try again in a minute.
            </p>
          )}
        </div>

        <div aria-live="polite">
          {quoteError ? (
            <Card>
              <CardBody>
                <h2 className="text-lg font-semibold text-navy">That measurement cannot be quoted</h2>
                <p role="alert" className={`mt-2 ${errorTextClasses}`}>
                  {quoteError}
                </p>
                <p className="mt-3 text-sm text-ink-muted">
                  Adjust the width or length and calculate again. Nothing has been ordered.
                </p>
              </CardBody>
            </Card>
          ) : quote ? (
            <Card>
              <CardBody>
                <h2 className="text-lg font-semibold text-navy">Your quote</h2>
                <p className="mt-3 text-sm text-ink-muted">
                  {formatDimensionsCm(quote.widthCm, quote.lengthCm)}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {quote.areaSqFt.toFixed(2)} square feet
                </p>

                {quote.requiresManualQuote ? (
                  <p className="mt-5 rounded-md border border-sand bg-cream p-4 text-sm text-navy">
                    The per-square-foot rate is not configured, so this price cannot be shown yet.
                    No order can be placed at an unknown price.
                  </p>
                ) : (
                  <>
                    <p className="mt-4 font-display text-4xl font-bold tabular-nums text-navy">
                      {formatINR(quote.pricePaise)}
                    </p>
                    <p className="mt-2 text-sm text-ink-muted">
                      Mat price only. Delivery is calculated from your pincode and shown before
                      payment. This is the same calculation the shop uses when you order.
                    </p>
                  </>
                )}

                <div className="mt-5 border-t border-sand pt-4">
                  <Link
                    href="/size-guide"
                    className="text-sm font-semibold text-navy underline decoration-orange decoration-2 underline-offset-4"
                  >
                    Compare with standard sizes
                  </Link>
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardBody>
                <h2 className="text-lg font-semibold text-navy">How the price is calculated</h2>
                <p className="mt-2 text-sm text-ink-muted">
                  Multiply the area in square feet by the shop&apos;s current rate per square foot,
                  then round to the nearest rupee. Nothing is added silently: the quote shows the
                  dimensions, the area and the rate.
                </p>
                {examples.length > 0 && (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <caption className="sr-only">Common sizes and their area</caption>
                      <thead>
                        <tr className="border-b border-sand text-left text-xs uppercase tracking-wide text-ink-muted">
                          <th scope="col" className="py-2 pr-3 font-semibold">
                            Size
                          </th>
                          <th scope="col" className="py-2 pr-3 font-semibold">
                            Dimensions
                          </th>
                          <th scope="col" className="py-2 text-right font-semibold">
                            Area
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {examples.map((size) => (
                          <tr key={size.label} className="border-b border-sand/70 last:border-0">
                            <th scope="row" className="py-2 pr-3 text-left font-semibold text-navy">
                              {size.label}
                            </th>
                            <td className="py-2 pr-3 text-ink-muted">
                              {formatDimensionsCm(size.widthCm, size.lengthCm)}
                            </td>
                            <td className="py-2 text-right text-ink-muted">
                              {areaSqFt(size.widthCm, size.lengthCm).toFixed(2)} sq ft
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="mt-5">
                  <ButtonLink href="/shop" variant="secondary" size="sm">
                    Browse standard mats
                  </ButtonLink>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
