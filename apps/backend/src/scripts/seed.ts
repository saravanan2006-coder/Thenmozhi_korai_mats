import type { CreateInventoryLevelInput, ExecArgs } from '@medusajs/framework/types'
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from '@medusajs/framework/utils'
import { createWorkflow, transform, WorkflowResponse } from '@medusajs/framework/workflows-sdk'
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresStep,
  updateStoresWorkflow,
} from '@medusajs/medusa/core-flows'

/**
 * Demo catalogue: six mats with admin-editable sizes, colours and prices.
 *
 * PRICES ARE SUGGESTIONS. The owner sets real prices in the Medusa admin; this
 * file only gives a realistic starting point so the storefront has something to
 * show. There is no MRP, no comparison price and no discount anywhere: see
 * docs/claims-policy.md.
 *
 * Sizes and colours come from the same list as `option_suggestion`
 * (database/seeds/004_catalogue_options.sql), so the admin picklists and the
 * seeded products agree. Nothing here is hard-coded in the storefront.
 *
 * Run once, on an empty database:
 *   pnpm --filter @tkm/backend seed
 * Re-running is safe: it exits early if the catalogue already has products.
 */

const updateStoreCurrencies = createWorkflow(
  'update-store-currencies',
  (input: {
    supported_currencies: { currency_code: string; is_default?: boolean }[]
    store_id: string
  }) => {
    const normalizedInput = transform({ input }, (data) => ({
      selector: { id: data.input.store_id },
      update: {
        supported_currencies: data.input.supported_currencies.map((currency) => ({
          currency_code: currency.currency_code,
          is_default: currency.is_default ?? false,
        })),
      },
    }))
    return new WorkflowResponse(updateStoresStep(normalizedInput))
  },
)

/** Physical sizes, shared with the database suggestion list. */
const SIZES = {
  '2x6': { label: '2 x 6 ft', widthCm: 61, lengthCm: 183 },
  '2.5x6': { label: '2.5 x 6 ft', widthCm: 76, lengthCm: 183 },
  '3x6': { label: '3 x 6 ft', widthCm: 91, lengthCm: 183 },
  '4x6': { label: '4 x 6 ft', widthCm: 122, lengthCm: 183 },
  '6x6': { label: '6 x 6 ft', widthCm: 183, lengthCm: 183 },
} as const

type SizeKey = keyof typeof SIZES

interface DemoProduct {
  title: string
  handle: string
  design: 'Plain weave' | 'Border stripe' | 'Diamond' | 'Check'
  sizes: SizeKey[]
  colours: string[]
  /** Suggested retail price in whole rupees, per size. */
  prices: Record<SizeKey, number>
  /** Suggested custom-size rate in paise per square foot. */
  customSizeRatePaisePerSqFt: number
  description: string
}

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    title: 'Natural Weave Floor Mat',
    handle: 'natural-weave-floor-mat',
    customSizeRatePaisePerSqFt: 45000,
    design: 'Plain weave',
    sizes: ['2x6', '3x6', '4x6'],
    colours: ['Natural', 'Coffee'],
    prices: { '2x6': 1299, '2.5x6': 1499, '3x6': 1899, '4x6': 2499, '6x6': 3299 },
    description:
      'A korai mat in a plain natural finish for living rooms and balconies. Wipe with a damp cloth and dry in the shade.',
  },
  {
    title: 'Maroon Border Floor Mat',
    handle: 'maroon-border-floor-mat',
    customSizeRatePaisePerSqFt: 48000,
    design: 'Border stripe',
    sizes: ['3x6', '4x6', '6x6'],
    colours: ['Maroon border', 'Natural'],
    prices: { '2x6': 1399, '2.5x6': 1599, '3x6': 1999, '4x6': 2599, '6x6': 3499 },
    description:
      'A korai mat with a maroon border for hallways and dining areas. Wipe clean and dry in the shade.',
  },
  {
    title: 'Olive Yoga Mat',
    handle: 'olive-yoga-mat',
    customSizeRatePaisePerSqFt: 42000,
    design: 'Plain weave',
    sizes: ['2x6', '2.5x6'],
    colours: ['Olive', 'Natural'],
    prices: { '2x6': 1199, '2.5x6': 1399, '3x6': 1699, '4x6': 2199, '6x6': 2999 },
    description:
      'A korai mat in olive for yoga and stretching at home. Roll it to store and wipe clean after use.',
  },
  {
    title: 'Check Picnic Mat',
    handle: 'check-picnic-mat',
    customSizeRatePaisePerSqFt: 46000,
    design: 'Check',
    sizes: ['4x6', '6x6'],
    colours: ['Multi-stripe', 'Indigo'],
    prices: { '2x6': 1299, '2.5x6': 1499, '3x6': 1999, '4x6': 2299, '6x6': 2999 },
    description:
      'A larger korai mat with a check pattern for terraces and family meals. Wipe clean and dry fully before rolling.',
  },
  {
    title: 'Diamond Living Room Mat',
    handle: 'diamond-living-room-mat',
    customSizeRatePaisePerSqFt: 52000,
    design: 'Diamond',
    sizes: ['3x6', '4x6', '6x6'],
    colours: ['Natural', 'Coffee'],
    prices: { '2x6': 1399, '2.5x6': 1699, '3x6': 1999, '4x6': 2699, '6x6': 3499 },
    description:
      'A korai mat with a diamond pattern for living rooms. Vacuum lightly, wipe spills, and dry in the shade.',
  },
  {
    title: 'Coffee Runner Mat',
    handle: 'coffee-runner-mat',
    customSizeRatePaisePerSqFt: 40000,
    design: 'Border stripe',
    sizes: ['2x6', '2.5x6'],
    colours: ['Coffee', 'Maroon border'],
    prices: { '2x6': 1099, '2.5x6': 1299, '3x6': 1599, '4x6': 2099, '6x6': 2899 },
    description:
      'A narrow korai runner for corridors and bedside use. Wipe clean, keep dry, and roll to store.',
  },
]

function skuPart(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export default async function seedDemoData({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const fulfillmentModuleService = container.resolve(Modules.FULFILLMENT)
  const salesChannelModuleService = container.resolve(Modules.SALES_CHANNEL)
  const storeModuleService = container.resolve(Modules.STORE)

  // Fail safe: never touch a database that already has products. Re-seeding a
  // live shop would duplicate variants and break stock history.
  const { data: existingProducts } = await query.graph({
    entity: 'product',
    fields: ['id'],
    pagination: { take: 1 },
  })
  if (existingProducts.length > 0) {
    logger.info('Catalogue already contains products — seed skipped.')
    return
  }

  logger.info('Seeding store, region and fulfilment data...')
  const [store] = await storeModuleService.listStores()
  let [defaultSalesChannel] = await salesChannelModuleService.listSalesChannels({
    name: 'Default Sales Channel',
  })

  if (!defaultSalesChannel) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: 'Default Sales Channel' }] },
    })
    defaultSalesChannel = result[0]
  }

  await updateStoreCurrencies(container).run({
    input: {
      store_id: store.id,
      supported_currencies: [{ currency_code: 'inr', is_default: true }],
    },
  })

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: { default_sales_channel_id: defaultSalesChannel.id },
    },
  })

  const { result: regionResult } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: 'India',
          currency_code: 'inr',
          countries: ['in'],
          // Medusa's system provider records payment as pending; our manual UPI
          // and COD flows mark it paid after the owner confirms the money.
          payment_providers: ['pp_system_default'],
        },
      ],
    },
  })
  const region = regionResult[0]

  // Medusa needs a tax region to calculate totals. The system provider returns
  // a zero rate for India; this is an internal record, not a tax claim on any
  // customer-facing document.
  await createTaxRegionsWorkflow(container).run({
    input: [{ country_code: 'in', provider_id: 'tp_system' }],
  })

  const { result: stockLocationResult } = await createStockLocationsWorkflow(container).run({
    input: {
      locations: [
        {
          name: 'Thenmozhi warehouse',
          address: { city: 'Chennai', country_code: 'IN', address_1: '' },
        },
      ],
    },
  })
  const stockLocation = stockLocationResult[0]

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: { default_location_id: stockLocation.id },
    },
  })

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: 'manual_manual' },
  })

  // The calculated provider must also be linked to the warehouse, or Medusa
  // will not offer its shipping option for this location.
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: 'tkm-shipping_tkm-shipping' },
  })

  let [shippingProfile] = await fulfillmentModuleService.listShippingProfiles({ type: 'default' })
  if (!shippingProfile) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: 'Default Shipping Profile', type: 'default' }] },
    })
    shippingProfile = result[0]
  }

  const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
    name: 'India delivery',
    type: 'shipping',
    service_zones: [
      {
        name: 'India',
        geo_zones: [{ country_code: 'in', type: 'country' }],
      },
    ],
  })

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
  })

  // One calculated delivery option. The fee comes from shipping_zone through
  // our `tkm-shipping` provider, so the browser cannot send it and the price
  // cannot drift from the table the owner edits. There is no flat price here.
  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: 'Standard delivery',
        price_type: 'calculated',
        provider_id: 'tkm-shipping_tkm-shipping',
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfile.id,
        type: {
          label: 'Standard',
          description: 'Delivered across India. The fee depends on your pincode zone.',
          code: 'standard',
        },
        rules: [
          { attribute: 'enabled_in_store', value: 'true', operator: 'eq' },
          { attribute: 'is_return', value: 'false', operator: 'eq' },
        ],
      },
    ],
  })

  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: stockLocation.id, add: [defaultSalesChannel.id] },
  })

  const existingApiKey = (
    await query.graph({ entity: 'api_key', fields: ['id'], filters: { type: 'publishable' } })
  ).data?.[0] as { id: string } | undefined

  let publishableApiKey: { id: string }
  if (existingApiKey) {
    publishableApiKey = existingApiKey
  } else {
    const {
      result: [createdKey],
    } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [{ title: 'Storefront', type: 'publishable', created_by: 'seed' }],
      },
    })
    if (!createdKey) throw new Error('Publishable API key was not created')
    publishableApiKey = createdKey
  }

  await linkSalesChannelsToApiKeyWorkflow(container).run({
    input: { id: publishableApiKey.id, add: [defaultSalesChannel.id] },
  })

  logger.info('Seeding six demo mats...')
  const { result: categories } = await createProductCategoriesWorkflow(container).run({
    input: { product_categories: [{ name: 'Mats', is_active: true }] },
  })
  const matsCategory = categories[0]

  const productsInput = DEMO_PRODUCTS.map((product) => {
    const sizeLabels = product.sizes.map((size) => SIZES[size].label)
    const variants = product.sizes.flatMap((size) =>
      product.colours.map((colour) => ({
        title: `${SIZES[size].label} / ${colour}`,
        sku: `TKM-${skuPart(product.handle)}-${size.toUpperCase()}-${skuPart(colour)}`,
        options: { Size: SIZES[size].label, Colour: colour, Design: product.design },
        prices: [{ amount: product.prices[size], currency_code: 'inr' }],
      })),
    )

    return {
      title: product.title,
      handle: product.handle,
      metadata: {
        custom_size_rate_paise_per_sqft: product.customSizeRatePaisePerSqFt,
      },
      description: product.description,
      category_ids: [matsCategory.id],
      status: ProductStatus.PUBLISHED,
      shipping_profile_id: shippingProfile.id,
      images: [{ url: '/images/placeholder-mat.svg' }],
      options: [
        { title: 'Size', values: sizeLabels },
        { title: 'Colour', values: product.colours },
        { title: 'Design', values: [product.design] },
      ],
      variants,
      sales_channels: [{ id: defaultSalesChannel.id }],
    }
  })

  const { result: createdProducts } = await createProductsWorkflow(container).run({
    input: { products: productsInput },
  })

  // Physical specs live in our own indexed table, not Medusa metadata, so the
  // size filter, the room calculator and shipping weight can query them.
  const specRows = createdProducts.flatMap((product) => {
    const demo = DEMO_PRODUCTS.find((candidate) => candidate.handle === product.handle)
    if (!demo) return []
    return (product.variants ?? []).flatMap((variant) => {
      const size = demo.sizes.find((key) => variant.title?.includes(SIZES[key].label))
      if (!size) return []
      const { widthCm, lengthCm } = SIZES[size]
      return [
        {
          variant_id: variant.id,
          width_cm: widthCm,
          length_cm: lengthCm,
          thickness_mm: 4,
          weight_grams: 1200 + Math.round((widthCm * lengthCm) / 40),
          is_custom_size: false,
          care_notes: 'Wipe clean, dry in shade, roll to store',
          updated_at: new Date(),
        },
      ]
    })
  })

  if (specRows.length > 0) {
    await db('variant_spec').insert(specRows).onConflict('variant_id').merge()
  }
  logger.info(`Seeded ${specRows.length} variant specs.`)

  logger.info('Seeding inventory levels...')
  const { data: inventoryItems } = await query.graph({ entity: 'inventory_item', fields: ['id'] })
  const inventoryLevels: CreateInventoryLevelInput[] = inventoryItems.map((item) => ({
    location_id: stockLocation.id,
    stocked_quantity: 100,
    inventory_item_id: item.id,
  }))
  if (inventoryLevels.length > 0) {
    await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: inventoryLevels } })
  }

  logger.info(`Catalogue seeded: ${createdProducts.length} products, region ${region.name}.`)
}
