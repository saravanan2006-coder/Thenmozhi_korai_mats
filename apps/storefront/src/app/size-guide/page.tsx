import type { Metadata } from 'next'
import type { ReactElement } from 'react'
import { areaSqFt } from '@tkm/shared'
import { ButtonLink } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { SITE_COPY } from '@/content/site'
import { listSizeSuggestions, type SizeSuggestion } from '@/lib/sizes'

export const metadata: Metadata = {
  title: 'Size guide',
  description:
    'Standard korai mat sizes in feet and centimetres, with the floor area each one covers.',
  alternates: { canonical: '/size-guide' },
}

// Sizes are admin-editable, so this is rendered per request (with a 60s fetch
// cache) rather than frozen into the build output.
export const dynamic = 'force-dynamic'

/**
 * Standard sizes are read from the admin's size suggestions. This page is
 * deliberately price-free: the same size can cost different amounts depending
 * on the mat, so quoting one price here would be misleading.
 */
export default async function SizeGuidePage(): Promise<ReactElement> {
  let sizes: SizeSuggestion[] = []
  let unavailable = false

  try {
    sizes = await listSizeSuggestions()
  } catch (error) {
    console.error('Size guide could not load size suggestions', error)
    unavailable = true
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-ink">Size guide</p>
      <h1 className="mt-3 text-3xl font-bold text-navy sm:text-4xl">Standard mat sizes</h1>
      <p className="mt-3 max-w-2xl text-ink-muted">
        {SITE_COPY.measurementsNote} Use the centimetre column when you measure your room, because
        that is the unit the shop quotes in.
      </p>

      {unavailable ? (
        <Card className="mt-8">
          <CardBody>
            <h2 className="font-semibold text-navy">The size list is not loading right now.</h2>
            <p className="mt-2 text-sm text-ink-muted">
              You can still price a custom size using your own measurements.
            </p>
            <div className="mt-4">
              <ButtonLink href="/custom-size" size="sm">
                Custom size calculator
              </ButtonLink>
            </div>
          </CardBody>
        </Card>
      ) : sizes.length === 0 ? (
        <Card className="mt-8">
          <CardBody>
            <h2 className="font-semibold text-navy">No standard sizes are configured yet.</h2>
            <p className="mt-2 text-sm text-ink-muted">
              The owner can add standard sizes in the admin dashboard. Until then, use the custom
              size calculator.
            </p>
          </CardBody>
        </Card>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-card border border-sand bg-white">
          <table className="w-full min-w-[32rem] border-collapse text-sm">
            <caption className="sr-only">
              Standard sizes with width, length and floor area covered
            </caption>
            <thead>
              <tr className="border-b border-sand bg-cream/60 text-left text-xs uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Size label
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Width
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Length
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Area
                </th>
              </tr>
            </thead>
            <tbody>
              {sizes.map((size) => (
                <tr key={size.label} className="border-b border-sand/70 last:border-0">
                  <th scope="row" className="px-4 py-3 text-left font-semibold text-navy">
                    {size.label}
                  </th>
                  <td className="px-4 py-3 text-ink-muted">{size.widthCm} cm</td>
                  <td className="px-4 py-3 text-ink-muted">{size.lengthCm} cm</td>
                  <td className="px-4 py-3 text-right text-ink-muted">
                    {areaSqFt(size.widthCm, size.lengthCm).toFixed(2)} sq ft
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="mt-10" aria-labelledby="measure-heading">
        <h2 id="measure-heading" className="text-2xl font-semibold text-navy">
          How to measure
        </h2>
        <ol className="mt-4 space-y-3 text-ink-muted">
          <li className="flex gap-3">
            <span className="font-display font-semibold text-orange-ink">1.</span>
            <span>Measure the floor area you want the mat to cover, not the furniture.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-display font-semibold text-orange-ink">2.</span>
            <span>
              Measure the shorter side first (width), then the longer side (length). Write both in
              centimetres.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-display font-semibold text-orange-ink">3.</span>
            <span>
              Check the total area in square feet. The calculator shows it before you see a price, so
              a typo like 900 cm is easy to spot.
            </span>
          </li>
        </ol>

        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/custom-size">Price a custom size</ButtonLink>
          <ButtonLink href="/shop" variant="secondary">
            Shop standard sizes
          </ButtonLink>
        </div>
      </section>

      <section className="mt-10 rounded-card border border-sand bg-white p-5">
        <h2 className="text-lg font-semibold text-navy">About the numbers</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Each row shows the size label and the centimetre dimensions used for that size. Prices
          differ by mat, so they are listed on each product page instead of here.
        </p>
      </section>
    </div>
  )
}
