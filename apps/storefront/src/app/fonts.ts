import localFont from 'next/font/local'

/**
 * Self-hosted variable fonts, both under the SIL Open Font License.
 *
 * `next/font/local` reads the files at build time and ships them from /_next,
 * so there is no request to a font CDN at build or at runtime, and the CSP can
 * keep `font-src 'self'`. The licence files sit next to the fonts.
 *
 *  - Fraunces: a warm old-style serif with an optical-size axis. Used for
 *    headings, prices and the brand mark.
 *  - Inter: a neutral, highly legible sans. Used for body copy and controls.
 */
export const displayFont = localFont({
  src: './fonts/Fraunces-Variable.woff2',
  variable: '--font-heading',
  display: 'swap',
  weight: '400 700',
  style: 'normal',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
})

export const bodyFont = localFont({
  src: './fonts/Inter-Variable.woff2',
  variable: '--font-body',
  display: 'swap',
  weight: '100 900',
  style: 'normal',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
})
