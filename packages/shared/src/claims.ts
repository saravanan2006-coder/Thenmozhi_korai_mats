/**
 * Copy guard shared by the app and tests.
 *
 * Two categories of wording are simply not allowed here:
 *  1. Claims about how a mat is produced. The business does not describe
 *     production, and "handmade"-style words imply a claim we do not make.
 *  2. Tax claims. The business is not registered, so no copy may imply tax
 *     registration, tax invoices, tax numbers or tax breakdowns.
 *
 * `scripts/copy-lint.mjs` enforces the same lists across the repo. The single
 * exception is docs/claims-policy.md, which has to name the words to ban them.
 * This list is also exported so admin copy can be validated before it is saved.
 */

export const MANUFACTURING_CLAIM_TERMS = [
  'handmade',
  'hand-made',
  'handwoven',
  'hand-woven',
  'handcrafted',
  'hand-crafted',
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
] as const

export const TAX_CLAIM_TERMS = [
  'gst invoice',
  'gstin',
  'tax invoice',
  'gst included',
  'input tax credit',
  'igst',
  'cgst',
  'sgst',
] as const

export interface BannedTermHit {
  term: string
  kind: 'manufacturing' | 'tax'
  index: number
}

/**
 * Return every banned phrase found in `text`, case-insensitively.
 * An empty array means the copy is safe to publish.
 */
export function findBannedCopy(text: string): BannedTermHit[] {
  const lower = text.toLowerCase()
  const hits: BannedTermHit[] = []

  for (const term of MANUFACTURING_CLAIM_TERMS) {
    let from = 0
    for (;;) {
      const index = lower.indexOf(term, from)
      if (index === -1) break
      hits.push({ term, kind: 'manufacturing', index })
      from = index + term.length
    }
  }

  for (const term of TAX_CLAIM_TERMS) {
    let from = 0
    for (;;) {
      const index = lower.indexOf(term, from)
      if (index === -1) break
      hits.push({ term, kind: 'tax', index })
      from = index + term.length
    }
  }

  return hits.sort((a, b) => a.index - b.index)
}

/** Convenience boolean for form validation. */
export function isSafeCopy(text: string): boolean {
  return findBannedCopy(text).length === 0
}
