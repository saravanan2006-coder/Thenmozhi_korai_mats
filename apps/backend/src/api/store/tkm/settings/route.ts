import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'

/**
 * Public storefront settings.
 *
 * The storefront must never hard-code an operational number such as the
 * custom-size rate. It also must never be able to read the whole `store_setting`
 * table, which contains future secrets (payment confirmation details, internal
 * notes). So this endpoint is an explicit allowlist:
 *
 *   - add a key here only after deciding it is safe for any visitor to read
 *   - every key is typed and validated below, never passed through blindly
 *
 * Responses are cacheable for a minute: these values change rarely, and a stale
 * minute of a *rate* is acceptable because the server recomputes the final price
 * at checkout. Never trust a rate sent back by a browser.
 */

export const PUBLIC_SETTING_KEYS = [
  'custom_size_rate_paise_per_sqft',
  'custom_size_max_short_side_cm',
  'custom_size_max_long_side_cm',
  'custom_size_max_area_sqft',
  'cod_max_paise',
  'return_window_days',
] as const

export type PublicSettingKey = (typeof PUBLIC_SETTING_KEYS)[number]

export interface PublicSettings {
  custom_size_rate_paise_per_sqft: number | null
  custom_size_max_short_side_cm: number | null
  custom_size_max_long_side_cm: number | null
  custom_size_max_area_sqft: number | null
  cod_max_paise: number | null
  return_window_days: number | null
}

const EMPTY_SETTINGS: PublicSettings = {
  custom_size_rate_paise_per_sqft: null,
  custom_size_max_short_side_cm: null,
  custom_size_max_long_side_cm: null,
  custom_size_max_area_sqft: null,
  cod_max_paise: null,
  return_window_days: null,
}

/** jsonb arrives parsed from pg, but a manually edited row may be a string. */
function asJson(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function asPositiveInteger(value: unknown): number | null {
  const parsed = typeof value === 'string' ? Number(value) : value
  return typeof parsed === 'number' && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)

  const rows = (await db('store_setting')
    .select('key', 'value')
    .whereIn('key', PUBLIC_SETTING_KEYS as unknown as string[])) as {
    key: PublicSettingKey
    value: unknown
  }[]

  const settings: PublicSettings = { ...EMPTY_SETTINGS }
  for (const row of rows) {
    if (!PUBLIC_SETTING_KEYS.includes(row.key)) continue
    if (row.key === 'custom_size_rate_paise_per_sqft') {
      settings.custom_size_rate_paise_per_sqft = asPositiveInteger(asJson(row.value))
    } else if (row.key === 'custom_size_max_short_side_cm') {
      settings.custom_size_max_short_side_cm = asPositiveInteger(asJson(row.value))
    } else if (row.key === 'custom_size_max_long_side_cm') {
      settings.custom_size_max_long_side_cm = asPositiveInteger(asJson(row.value))
    } else if (row.key === 'custom_size_max_area_sqft') {
      settings.custom_size_max_area_sqft = asPositiveInteger(asJson(row.value))
    } else if (row.key === 'cod_max_paise') {
      settings.cod_max_paise = asPositiveInteger(asJson(row.value))
    } else if (row.key === 'return_window_days') {
      settings.return_window_days = asPositiveInteger(asJson(row.value))
    }
  }

  // A short public cache. `stale-while-revalidate` keeps a CDN warm without
  // ever serving a value for longer than the next revalidation window.
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  res.json({ settings })
}
