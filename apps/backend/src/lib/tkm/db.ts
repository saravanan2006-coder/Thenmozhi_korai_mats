/**
 * A narrow view of the Knex connection Medusa puts in the container.
 *
 * Medusa's own type for `PG_CONNECTION` is Knex, but importing Knex types into
 * this app is fragile across Medusa upgrades. This interface lists only the
 * methods we use; TanStack-style chaining still works because each method
 * returns the same Query type.
 */
export type Row = Record<string, unknown>

export interface Query extends PromiseLike<Row[]> {
  join(column: string, left: string, right: string): Query
  select(...columns: string[]): Query
  where(column: string | Row, value?: unknown): Query
  whereIn(column: string, values: readonly unknown[]): Query
  whereNotNull(column: string): Query
  orderBy(column: string, direction?: 'asc' | 'desc'): Query
  first(...columns: string[]): Promise<Row | undefined>
  insert(data: Row | Row[]): Query
  update(data: Row): Query
  onConflict(column: string): Query
  ignore(): Query
  returning(columns: string | string[]): Promise<Row[]>
  del(): Promise<number>
}

export type Db = (table: string) => Query

export interface ShippingZoneRow {
  code: string
  name: string
  fee_paise: string | number
  free_shipping_threshold_paise: string | number | null
  eta_min_days: number
  eta_max_days: number
  cod_available: boolean
  is_active: boolean
  pincode_cod_available: boolean | null
  serviceable: boolean
}

export function asInteger(value: unknown): number | null {
  let parsed: unknown = value
  if (value && typeof value === 'object') {
    const record = value as { value?: unknown; numeric?: unknown }
    parsed = record.value ?? record.numeric
  }
  if (typeof parsed === 'string') {
    const trimmed = parsed.trim()
    if (trimmed === '') return null
    parsed = Number(trimmed)
  }
  return typeof parsed === 'number' && Number.isSafeInteger(parsed) ? parsed : null
}

/**
 * Look up a pincode. Absence of a row means "not serviceable" (deny by
 * default); we never infer serviceability from a pincode prefix.
 */
export async function findPincodeZone(
  db: Db,
  pincode: string,
): Promise<ShippingZoneRow | null> {
  const row = (await db('pincode_serviceability as p')
    .join('shipping_zone as z', 'z.code', 'p.zone_code')
    .where('p.pincode', pincode)
    .first(
      'p.serviceable',
      'p.cod_available as pincode_cod_available',
      'z.code',
      'z.name',
      'z.fee_paise',
      'z.free_shipping_threshold_paise',
      'z.eta_min_days',
      'z.eta_max_days',
      'z.cod_available',
      'z.is_active',
    )) as ShippingZoneRow | undefined

  return row ?? null
}

/** Read a jsonb setting. A missing row returns null; the value is already parsed. */
export async function readSetting(db: Db, key: string): Promise<unknown> {
  const row = (await db('store_setting').select('value').where({ key }).first()) as
    | { value: unknown }
    | undefined
  if (!row) return null
  // A jsonb column arrives already parsed by node-postgres (a JS string, number,
  // object, …). Parsing a string again would turn "8526…@okbizaxis" into null.
  return row.value
}

/** Append an audit row. Never let audit failure break the customer action. */
export async function writeAudit(
  db: Db,
  entry: {
    actorType: 'customer' | 'staff' | 'system'
    actorId?: string | null
    action: string
    entityType?: string | null
    entityId?: string | null
    requestId?: string | null
    ipHash?: string | null
    userAgent?: string | null
    metadata?: Record<string, unknown>
  },
): Promise<void> {
  try {
    await db('audit_log').insert({
      actor_type: entry.actorType,
      actor_id: entry.actorId ?? null,
      action: entry.action,
      entity_type: entry.entityType ?? null,
      entity_id: entry.entityId ?? null,
      request_id: entry.requestId ?? null,
      ip_hash: entry.ipHash ?? null,
      user_agent: entry.userAgent ?? null,
      metadata: entry.metadata ?? {},
    })
  } catch (error) {
    // Audit is important but should not roll back a paid order; log loudly.
    console.error('Could not write audit row', error)
  }
}

/** The zone's COD flag, with a pincode-level override when present. */
export function codAvailableForZone(row: ShippingZoneRow): boolean {
  return row.pincode_cod_available === null
    ? row.cod_available === true
    : row.pincode_cod_available === true
}
