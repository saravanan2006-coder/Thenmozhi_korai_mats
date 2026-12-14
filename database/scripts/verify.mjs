#!/usr/bin/env node
/**
 * Database verification — proves the schema and seeds actually work on a real
 * PostgreSQL server, and that the least-privilege grants hold.
 *
 * Run:  DATABASE_URL=... DATABASE_URL_MIGRATOR=... pnpm db:verify
 *
 * Safe to run repeatedly: the schema is guarded with IF NOT EXISTS and every
 * seed uses ON CONFLICT DO NOTHING.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const { Client } = pg
const here = dirname(fileURLToPath(import.meta.url))
const dbDir = join(here, '..')

const migratorUrl = process.env.DATABASE_URL_MIGRATOR
const appUrl = process.env.DATABASE_URL

if (!migratorUrl || !appUrl) {
  console.error('DATABASE_URL and DATABASE_URL_MIGRATOR must be set. See .env.example.')
  process.exit(1)
}

let passed = 0
let failed = 0

/** Run one named check. `fn` throws to fail. */
async function check(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`  ✔ ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  ✖ ${name}\n      ${err.message}`)
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message)
}

/** Assert that a statement rejects with a given PostgreSQL SQLSTATE. */
async function expectSqlState(client, sql, params, code) {
  try {
    await client.query(sql, params)
  } catch (err) {
    if (err.code !== code) {
      throw new Error(`expected SQLSTATE ${code}, got ${err.code}: ${err.message}`)
    }
    return
  }
  throw new Error(`expected SQLSTATE ${code}, but the statement succeeded`)
}

async function main() {
  const migrator = new Client({ connectionString: migratorUrl })
  await migrator.connect()

  console.log('\nSchema')
  await migrator.query(readFileSync(join(dbDir, 'schema.sql'), 'utf8'))
  console.log('  ✔ schema.sql applied')

  console.log('\nSeeds (each file applied twice to prove idempotency)')
  const seedsDir = join(dbDir, 'seeds')
  const seedFiles = readdirSync(seedsDir).filter((f) => f.endsWith('.sql')).sort()
  expect(seedFiles.length > 0, 'no seed files found')
  for (const file of seedFiles) {
    const sql = readFileSync(join(seedsDir, file), 'utf8')
    await migrator.query(sql)
    await migrator.query(sql)
    console.log(`  ✔ ${file} applied twice`)
  }

  console.log('\nStructure')
  const expectedTables = [
    'audit_log',
    'bulk_quote',
    'consent_record',
    'content_page',
    'faq_item',
    'idempotency_key',
    'invoice',
    'media_asset',
    'option_suggestion',
    'pincode_serviceability',
    'review',
    'review_photo',
    'review_vote',
    'search_log',
    'shipping_zone',
    'store_setting',
    'upi_payment',
    'variant_spec',
    'wishlist_item',
  ]
  const { rows: tableRows } = await migrator.query(
    `select tablename from pg_tables where schemaname = 'public'`,
  )
  const tables = new Set(tableRows.map((r) => r.tablename))
  await check('all 19 custom tables exist', () => {
    const missing = expectedTables.filter((t) => !tables.has(t))
    expect(missing.length === 0, `missing tables: ${missing.join(', ')}`)
  })

  await check('no tax columns in our tables', async () => {
    // Medusa's own tax module has tax_region / tax_rate tables. That is internal
    // commerce plumbing, not a customer-facing tax claim. This check is about
    // the tables WE own.
    const { rows } = await migrator.query(
      `select table_name, column_name
         from information_schema.columns
        where table_schema = 'public'
          and table_name = any($1::text[])
          and (column_name ilike '%gst%' or column_name ilike '%tax%' or column_name ilike '%hsn%')`,
      [expectedTables],
    )
    expect(rows.length === 0, `tax-ish columns found: ${JSON.stringify(rows)}`)
  })

  console.log('\nShipping (deny by default)')
  await check('known pincode resolves to a zone with a fee', async () => {
    const { rows } = await migrator.query(
      `select z.code, z.fee_paise
         from pincode_serviceability p
         join shipping_zone z on z.code = p.zone_code
        where p.pincode = '600001'`,
    )
    expect(rows.length === 1, 'pincode 600001 is not mapped')
    expect(Number(rows[0].fee_paise) === 0, 'TN fee should start at 0')
  })

  await check('unmapped pincode returns no row (not serviceable)', async () => {
    const { rows } = await migrator.query(
      `select 1 from pincode_serviceability where pincode = '999999'`,
    )
    expect(rows.length === 0, 'an unmapped pincode was treated as serviceable')
  })

  await check('cash on delivery is off for every launch zone and pincode', async () => {
    const { rows } = await migrator.query(
      `select (select count(*) from shipping_zone where cod_available)::int as zones,
              (select count(*) from pincode_serviceability where cod_available)::int as pincodes`,
    )
    expect(
      rows[0].zones === 0 && rows[0].pincodes === 0,
      `COD is still enabled (${rows[0].zones} zone(s), ${rows[0].pincodes} pincode(s)); launch is UPI-only`,
    )
  })

  console.log('\nMoney and invoice invariants')
  const invoiceColumns = `(order_id, invoice_number, financial_year, buyer_name, buyer_address,
      subtotal_paise, shipping_paise, discount_paise, total_paise, issued_by)`

  await check('invoice total must equal subtotal + shipping - discount', async () => {
    await expectSqlState(
      migrator,
      `insert into invoice ${invoiceColumns} values ($1,'TEST-INV-1','2026-27','Test Buyer','Test Address',10000,4900,0,10000,'test')`,
      ['test-order-bad'],
      '23514',
    )
    await migrator.query(
      `insert into invoice ${invoiceColumns} values ('test-order-good','TEST-INV-2','2026-27','Test Buyer','Test Address',10000,4900,0,14900,'test')`,
    )
    await migrator.query(`delete from invoice where invoice_number like 'TEST-INV-%'`)
  })

  await check('money columns are integer paise, never float/numeric', async () => {
    const { rows } = await migrator.query(
      `select column_name, data_type
         from information_schema.columns
        where table_schema = 'public'
          and column_name like '%paise'
          and data_type not in ('bigint','integer')`,
    )
    expect(rows.length === 0, `non-integer money columns: ${JSON.stringify(rows)}`)
  })

  console.log('\nManual UPI payments')
  await check('a second row with the same UTR is rejected', async () => {
    // A fixed UTR would collide with a row left by an earlier manual test and
    // make this check fail on a database that is otherwise correct. Clean up
    // our own rows and use a run-specific 12-digit value.
    await migrator.query(`delete from upi_payment where order_id like 'test-upi-%'`)
    const firstUtr = `9${String(Date.now()).slice(-11)}`
    const insert = `insert into upi_payment
        (order_id, order_public_ref, amount_paise, utr)
      values ($1, $2, 14900, $3)`
    await migrator.query(insert, ['test-upi-1', 'TKM-TEST-1', firstUtr])
    await expectSqlState(migrator, insert, ['test-upi-2', 'TKM-TEST-2', firstUtr], '23505')
    await migrator.query(`delete from upi_payment where order_id like 'test-upi-%'`)
  })

  await check('a verified row must carry verifier and timestamp', async () => {
    await migrator.query(`delete from upi_payment where order_id like 'test-upi-%'`)
    const verifiedUtr = `8${String(Date.now()).slice(-11)}`
    await expectSqlState(
      migrator,
      `insert into upi_payment (order_id, order_public_ref, amount_paise, utr, status)
       values ('test-upi-3','TKM-TEST-3',14900,$1,'verified')`,
      [verifiedUtr],
      '23514',
    )
    await migrator.query(`delete from upi_payment where order_id like 'test-upi-%'`)
  })

  console.log('\nLeast privilege (app role)')
  const app = new Client({ connectionString: appUrl })
  await app.connect()

  await check('app role can read catalogue settings', async () => {
    const { rows } = await app.query(`select count(*)::int as n from store_setting`)
    expect(Number(rows[0].n) > 0, 'store_setting is empty or unreadable')
  })

  await check('app role cannot UPDATE the audit log', async () => {
    await expectSqlState(app, `update audit_log set action = 'tampered'`, [], '42501')
  })

  await check('app role cannot DDL (alter table)', async () => {
    await expectSqlState(app, `alter table store_setting add column evil text`, [], '42501')
  })

  await app.end()
  await migrator.end()

  console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'}: ${passed} passed, ${failed} failed\n`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
