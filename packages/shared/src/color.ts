/**
 * Brand palette and WCAG contrast maths.
 *
 * The palette lives here so tests can prove every text/background pair used by
 * the storefront passes WCAG AA (4.5:1 for normal text, 3:1 for large text and
 * focus indicators). The CSS token values in `globals.css` are checked against
 * this object, so a colour cannot drift between design and test.
 *
 * The rule the owner set: orange buttons always carry deep-navy text. White on
 * orange is 3.2:1 and fails, so it must never appear.
 */

export const PALETTE = {
  navy: '#10263f',
  navySoft: '#1b3a5c',
  /** Primary call-to-action background. */
  orange: '#ff7a1a',
  /** Hover shade for the orange button; still paired with navy text. */
  orangeDeep: '#e8650a',
  /** Darker orange for small text on cream. #ff7a1a is only 2.4:1 there. */
  orangeInk: '#9c3d00',
  cream: '#faf6f0',
  sand: '#eadfcf',
  white: '#ffffff',
  ink: '#10263f',
  inkMuted: '#4a5a6b',
} as const

export type PaletteName = keyof typeof PALETTE

/** Relative luminance of a #rrggbb colour, per WCAG 2.x. */
export function relativeLuminance(hex: string): number {
  const normalized = hex.trim().toLowerCase()
  if (!/^#[0-9a-f]{6}$/.test(normalized)) {
    throw new Error(`expected a #rrggbb colour, got "${hex}"`)
  }

  const channel = (offset: number): number => {
    const value = Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }

  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/**
 * Contrast ratio between two colours, from 1 (identical) to 21 (black/white).
 * Order does not matter: the lighter colour is always the numerator.
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const a = relativeLuminance(hexA)
  const b = relativeLuminance(hexB)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}

export const WCAG = {
  /** Normal body text. */
  AA_TEXT: 4.5,
  /** Text at 24px+, or 18.66px+ bold. */
  AA_LARGE_TEXT: 3,
  /** Non-text UI: focus rings, borders that carry meaning, icons. */
  AA_NON_TEXT: 3,
} as const

/** Text/background pairs the storefront actually renders. */
export const REQUIRED_CONTRAST_PAIRS = [
  { name: 'body text on cream', foreground: 'navy', background: 'cream', minimum: WCAG.AA_TEXT },
  { name: 'muted text on cream', foreground: 'inkMuted', background: 'cream', minimum: WCAG.AA_TEXT },
  { name: 'muted text on white', foreground: 'inkMuted', background: 'white', minimum: WCAG.AA_TEXT },
  { name: 'navy text on white', foreground: 'navy', background: 'white', minimum: WCAG.AA_TEXT },
  { name: 'orange button text (navy on orange)', foreground: 'navy', background: 'orange', minimum: WCAG.AA_TEXT },
  { name: 'orange button hover (navy on deep orange)', foreground: 'navy', background: 'orangeDeep', minimum: WCAG.AA_TEXT },
  { name: 'orange small text on cream', foreground: 'orangeInk', background: 'cream', minimum: WCAG.AA_TEXT },
  { name: 'orange small text on white', foreground: 'orangeInk', background: 'white', minimum: WCAG.AA_TEXT },
  // Focus is drawn as a navy outline with an orange outer halo. The navy line
  // carries the contrast on light surfaces; the orange halo keeps focus visible
  // on the dark navy band (5.9:1 there). The halo alone on cream is decorative.
  { name: 'focus inner ring on cream', foreground: 'navy', background: 'cream', minimum: WCAG.AA_NON_TEXT },
  { name: 'focus inner ring on white', foreground: 'navy', background: 'white', minimum: WCAG.AA_NON_TEXT },
  { name: 'focus inner ring on orange button', foreground: 'navy', background: 'orange', minimum: WCAG.AA_NON_TEXT },
  { name: 'focus halo on navy', foreground: 'orange', background: 'navy', minimum: WCAG.AA_NON_TEXT },
  { name: 'white text on navy', foreground: 'white', background: 'navy', minimum: WCAG.AA_TEXT },
] as const
