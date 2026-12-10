#!/usr/bin/env node
/**
 * Copy lint — fails the build when banned wording reaches customer-facing code.
 *
 * Why this exists: the business must not make any claim about how the mats are
 * produced, and must not imply tax registration. A human reviewer forgets; a
 * test does not. See docs/claims-policy.md.
 *
 * Run: pnpm check:copy
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname

/** Manufacturing-process claims: banned everywhere except the policy doc. */
const MANUFACTURING = [
  'handmade',
  'hand-made',
  'handwoven',
  'hand-woven',
  'hand-crafted',
  'handcrafted',
  'hand crafted',
  'machine-made',
  'machine made',
  'machine-woven',
  'machine woven',
  'factory-made',
  'factory made',
  'factory direct',
  'factory-direct',
  'artisan-made',
  'artisanal',
]

/** Tax claims: banned in anything a customer can see. */
const TAX = ['gst invoice', 'gstin', 'tax invoice', 'gst included', 'input tax credit', 'igst', 'cgst', 'sgst']

const SCAN_DIRS = ['apps', 'packages', 'database', 'scripts']
const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.sql', '.md', '.yaml', '.yml', '.css', '.html'])
const SKIP_DIRS = new Set(['node_modules', '.next', 'dist', 'build', 'coverage', '.git', '.medusa', '.turbo'])
const SKIP_FILES = new Set([
  'claims-policy.md',
  'copy-lint.mjs',
  'check-secrets.sh',
  'pnpm-lock.yaml',
  // The ban list and its tests must name the banned terms to enforce them.
  'claims.ts',
  'claims.test.ts',
  // DDL comments explain what the invoice must NOT contain; no customer copy.
  'schema.sql',
])

function* walk(dir) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue
    const full = join(dir, name)
    const stat = statSync(full)
    if (stat.isDirectory()) yield* walk(full)
    else if (TEXT_EXT.has(extname(name)) && !SKIP_FILES.has(name)) yield full
  }
}

const problems = []

for (const dir of SCAN_DIRS) {
  for (const file of walk(join(ROOT, dir))) {
    const rel = relative(ROOT, file)
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => {
      const lower = line.toLowerCase()
      for (const term of MANUFACTURING) {
        if (lower.includes(term)) {
          problems.push({ rel, line: i + 1, term, kind: 'manufacturing claim' })
        }
      }
      for (const term of TAX) {
        if (lower.includes(term)) {
          problems.push({ rel, line: i + 1, term, kind: 'tax claim' })
        }
      }
    })
  }
}

if (problems.length) {
  console.error(`\n✖ copy-lint failed: ${problems.length} banned phrase(s)\n`)
  for (const p of problems) {
    console.error(`  ${p.rel}:${p.line}  [${p.kind}]  "${p.term}"`)
  }
  console.error('\nSee docs/claims-policy.md. Describe the product, never its production, and never mention tax.\n')
  process.exit(1)
}

console.log('✔ copy-lint clean: no manufacturing or tax claims found')
