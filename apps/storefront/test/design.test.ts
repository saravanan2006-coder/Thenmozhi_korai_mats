import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PALETTE } from '@tkm/shared'
import { describe, expect, it } from 'vitest'

/**
 * Guards the design rules that are easy to break by accident:
 *  - every CSS colour token matches the tested palette in @tkm/shared
 *  - orange is never used as text on a light surface (it fails contrast)
 *  - white is never placed on orange (also fails)
 *  - no price is hard-coded in the storefront
 *  - raw HTML injection exists only in the JSON-LD component
 */

const SRC = new URL('../src/', import.meta.url).pathname
const GLOBALS = join(SRC, 'app/globals.css')

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })
}

function sourceFiles(): string[] {
  return walk(SRC).filter((file) => /\.(ts|tsx|css)$/.test(file))
}

describe('design tokens', () => {
  const css = readFileSync(GLOBALS, 'utf8')
  const tokens = Object.fromEntries(
    [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((match) => {
      const name = match[1]!.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
      return [name, match[2]!.toLowerCase()]
    }),
  )

  it('defines every palette colour exactly', () => {
    for (const [name, value] of Object.entries(PALETTE)) {
      expect(tokens[name], `missing CSS token --color-${name}`).toBe(value)
    }
  })

  it('does not define colours outside the palette', () => {
    expect(Object.keys(tokens).sort()).toEqual(Object.keys(PALETTE).sort())
  })

  it('wires the self-hosted fonts into the theme', () => {
    expect(css).toMatch(/--font-sans:\s*var\(--font-body\)/)
    expect(css).toMatch(/--font-display:\s*var\(--font-heading\)/)
  })

  it('keeps the reduced-motion override', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
  })
})

describe('copy and styling rules in source', () => {
  const files = sourceFiles()

  it('never uses plain or deep orange as a text colour', () => {
    const offenders: string[] = []
    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, index) => {
        if (/text-orange(?!-ink)/.test(line)) {
          offenders.push(`${file}:${index + 1}  ${line.trim()}`)
        }
      })
    }
    expect(offenders).toEqual([])
  })

  it('never pairs white text with an orange background', () => {
    const offenders: string[] = []
    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, index) => {
        const whiteOnOrange = /bg-orange[^"'`\n]*text-white/.test(line)
        const orangeBehindWhite = /text-white[^"'`\n]*bg-orange/.test(line)
        if (whiteOnOrange || orangeBehindWhite) offenders.push(`${file}:${index + 1}  ${line.trim()}`)
      })
    }
    expect(offenders).toEqual([])
  })

  it('has no hard-coded rupee prices', () => {
    const offenders: string[] = []
    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split('\n')
      lines.forEach((line, index) => {
        // Comments may quote an example amount; only rendered strings matter.
        const isComment = /^\s*(\*|\/\/|\/\*)/.test(line)
        if (!isComment && /₹\s*\d/.test(line)) {
          offenders.push(`${file}:${index + 1}  ${line.trim()}`)
        }
      })
    }
    expect(offenders).toEqual([])
  })

  it('only renders raw HTML in the JSON-LD component', () => {
    const offenders = files.filter(
      (file) => !file.endsWith('components/json-ld.tsx') && readFileSync(file, 'utf8').includes('dangerouslySetInnerHTML'),
    )
    expect(offenders).toEqual([])
  })
})
