import type { ExecArgs } from '@medusajs/framework/types'
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils'
import { createShippingOptionsWorkflow } from '@medusajs/medusa/core-flows'

/**
 * Install the calculated shipping option used by the storefront.
 *
 * WHY THIS EXISTS
 * The seed used to create a flat ₹0 "Standard delivery" option as a
 * placeholder. A flat option is a liability: its price lives inside Medusa and
 * can silently drift from the shipping_zone table the owner edits. This script
 * replaces it with a `calculated` option backed by our `tkm-shipping` provider,
 * which reads shipping_zone + pincode_serviceability for every cart.
 *
 * RUNNING
 *   pnpm --filter @tkm/backend exec medusa exec ./src/scripts/setup-shipping.ts
 * or, from the repo root once the database is seeded:
 *   pnpm --filter @tkm/backend setup:shipping
 *
 * It is safe to run more than once: if the calculated option already exists it
 * only cleans up leftover flat ₹0 placeholders.
 */

/** The identifier Medusa assigns to a module provider is "<module>-<identifier>". */
const PROVIDER_ID = 'tkm-shipping_tkm-shipping'

type FulfillmentService = {
  listShippingOptions(filters: Record<string, unknown>): Promise<{ id: string }[]>
  listShippingProfiles(filters: Record<string, unknown>): Promise<{ id: string }[]>
  deleteShippingOptions(ids: string[]): Promise<unknown>
}

type Logger = { info(message: string): void; warn(message: string): void }

/**
 * Remove the old flat ₹0 option so a customer can never pick free shipping by
 * accident. We only touch options from the stock `manual` provider named
 * "Standard delivery"; any real option the owner created is left alone.
 * A cart that already references the deleted option will be rebuilt by the
 * storefront on its next request, which is acceptable for the placeholder.
 */
async function removeFlatPlaceholders(
  fulfillment: FulfillmentService,
  logger: Logger,
): Promise<void> {
  const stale = await fulfillment.listShippingOptions({
    provider_id: 'manual_manual',
    price_type: 'flat',
    name: 'Standard delivery',
  })

  for (const option of stale) {
    try {
      await fulfillment.deleteShippingOptions([option.id])
      logger.info(`Removed flat ₹0 placeholder shipping option ${option.id}`)
    } catch (error) {
      // A historic cart/order may still point at it. The calculated option is
      // what new carts see, so a failed cleanup is noisy but not fatal.
      logger.warn(
        `Could not remove flat shipping option ${option.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    }
  }
}

export default async function setupShipping({ container }: ExecArgs): Promise<void> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)
  const fulfillment = container.resolve<FulfillmentService>(Modules.FULFILLMENT)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const alreadyInstalled = await fulfillment.listShippingOptions({
    provider_id: PROVIDER_ID,
  })
  if (alreadyInstalled.length > 0) {
    logger.info(
      `Calculated shipping option already present: ${alreadyInstalled[0].id}`,
    )
    await removeFlatPlaceholders(fulfillment, logger)
    return
  }

  const [profile] = await fulfillment.listShippingProfiles({ type: 'default' })
  if (!profile) {
    throw new Error(
      'Default shipping profile not found. Run `pnpm --filter @tkm/backend seed` first.',
    )
  }

  // Medusa refuses to create a shipping option whose provider is not enabled
  // for the warehouse. Create the link first; it is idempotent in practice
  // because we only reach here when the calculated option does not exist yet.
  const { data: locations } = (await query.graph({
    entity: 'stock_location',
    fields: ['id'],
  })) as { data: { id: string }[] }
  const locationId = locations[0]?.id
  if (!locationId) {
    throw new Error('No stock location found. Run `pnpm seed` first.')
  }

  const link = container.resolve<{
    create(links: Record<string, Record<string, string>>): Promise<unknown>
  }>(ContainerRegistrationKeys.LINK)
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: locationId },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: PROVIDER_ID },
  })

  const { data: sets } = (await query.graph({
    entity: 'fulfillment_set',
    fields: ['id', 'name', 'service_zones.id', 'service_zones.name'],
    filters: { name: 'India delivery' },
  })) as { data: { id: string; service_zones?: { id: string }[] }[] }

  const zoneId = sets[0]?.service_zones?.[0]?.id
  if (!zoneId) {
    throw new Error(
      'India delivery service zone not found. Run `pnpm --filter @tkm/backend seed` first.',
    )
  }

  const { result } = await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: 'Standard delivery',
        price_type: 'calculated',
        provider_id: PROVIDER_ID,
        service_zone_id: zoneId,
        shipping_profile_id: profile.id,
        type: {
          label: 'Standard',
          description:
            'Delivered across India. The fee depends on your pincode zone.',
          code: 'standard',
        },
        rules: [
          { attribute: 'enabled_in_store', value: 'true', operator: 'eq' },
          { attribute: 'is_return', value: 'false', operator: 'eq' },
        ],
      },
    ],
  })

  logger.info(`Created calculated shipping option ${result[0]?.id}`)
  await removeFlatPlaceholders(fulfillment, logger)
}
