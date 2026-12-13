import 'server-only'
import { cookies, headers } from 'next/headers'
import { createCart, getCart, type ApiCart } from './tkm-api'

/**
 * The customer's cart lives in a random Medusa id held in an HttpOnly cookie.
 * The browser never sees the cart contents in a URL, and the id cannot be read
 * by JavaScript, so an XSS bug cannot exfiltrate the cart session.
 */
export const CART_COOKIE = 'tkm_cart'
export const CSRF_COOKIE = 'tkm_csrf'

const COOKIE_MAX_AGE = 60 * 60 * 24 * 30
const isProduction = process.env.NODE_ENV === 'production'

const CART_ID = /^cart_[A-Za-z0-9]{10,}$/

export async function readCartId(): Promise<string | null> {
  const jar = await cookies()
  const value = jar.get(CART_COOKIE)?.value
  return value && CART_ID.test(value) ? value : null
}

export async function writeCartId(id: string): Promise<void> {
  if (!CART_ID.test(id)) throw new Error('Refusing to store an invalid cart id')
  const jar = await cookies()
  jar.set(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  })
}

export async function clearCartId(): Promise<void> {
  const jar = await cookies()
  jar.delete(CART_COOKIE)
}

/** The cart for display. Never creates a cart: a crawler must not fill the DB. */
export async function getCurrentCart(): Promise<ApiCart | null> {
  const id = await readCartId()
  if (!id) return null
  const cart = await getCart(id)
  if (!cart && id) {
    // The cart was completed or removed; forget the stale id.
    await clearCartId()
  }
  return cart
}

/**
 * The cart for a mutation. Reuses the cookie's cart when it still exists,
 * otherwise starts a fresh one and stores its id.
 */
export async function cartForMutation(): Promise<ApiCart> {
  const id = await readCartId()
  if (id) {
    const existing = await getCart(id)
    if (existing) return existing
  }
  const cart = await createCart()
  await writeCartId(cart.id)
  return cart
}

/**
 * The CSRF token rendered into forms. Middleware issues it with the response so
 * every page has one and the cookie and the field always match.
 */
export async function getCsrfToken(): Promise<string> {
  const headerStore = await headers()
  const fromHeader = headerStore.get('x-csrf-token')
  if (fromHeader) return fromHeader
  const jar = await cookies()
  return jar.get(CSRF_COOKIE)?.value ?? ''
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return mismatch === 0
}

/**
 * Every Server Action calls this first. Two independent controls:
 *  1. the Origin must be this exact host (blocks a form posted from another site),
 *  2. the hidden field must equal the HttpOnly CSRF cookie (double submit).
 */
export async function assertTrustedForm(formData: FormData): Promise<void> {
  const headerStore = await headers()
  const origin = headerStore.get('origin')
  const host = headerStore.get('x-forwarded-host') ?? headerStore.get('host')

  if (!origin || !host) throw new Error('Request origin is missing')
  let originHost: string
  try {
    originHost = new URL(origin).host
  } catch {
    throw new Error('Request origin is not a URL')
  }
  if (originHost !== host) throw new Error('Cross-origin request rejected')

  const jar = await cookies()
  const expected = jar.get(CSRF_COOKIE)?.value
  const provided = formData.get('csrf')
  if (!expected || typeof provided !== 'string' || !timingSafeEqualString(expected, provided)) {
    throw new Error('Form token is missing or invalid')
  }
}

export function readText(formData: FormData, name: string, maxLength = 200): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

/** Only allow a same-site path as a redirect target. */
export function safeReturnTo(value: string): string {
  return value.startsWith('/') && !value.startsWith('//') ? value : '/shop'
}

/**
 * Turnstile token for this submission.
 *
 * A real widget writes `cf-turnstile-response`. The public test site key is
 * documented to accept any token, and the matching test secret is refused by
 * the backend in production, so we may send a fixed token for test keys. This
 * branch cannot trigger with a production site key.
 */
export function turnstileTokenFrom(formData: FormData): string {
  const widget = formData.get('cf-turnstile-response')
  if (typeof widget === 'string' && widget.length > 0) return widget.slice(0, 2048)
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''
  if (siteKey.startsWith('1x00000000000000000000')) return 'test-key-always-passes'
  return ''
}
