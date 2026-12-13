import { NextResponse, type NextRequest } from 'next/server'

/**
 * Per-request correlation id, CSRF token and Content-Security-Policy.
 *
 * The CSP carries a fresh nonce. Next.js reads it from this header and applies
 * it to its own bootstrap scripts, so `script-src` needs neither 'unsafe-inline'
 * nor a list of chunk hashes. Anything inline we render ourselves (JSON-LD,
 * the Turnstile loader) must carry the same nonce.
 *
 * Deliberate exceptions, all narrow:
 *  - dev only: 'unsafe-eval' for React Refresh, and inline styles for the dev
 *    overlay. Production has neither.
 *  - style-src-attr 'unsafe-inline': next/image emits a style attribute for
 *    `color: transparent` while an image loads. It affects only style
 *    *attributes*, never stylesheets or scripts.
 *  - challenges.cloudflare.com is allowed on checkout and order pages only,
 *    for the Turnstile bot check. No other page may load it.
 *
 * The CSRF token is a random UUID in an HttpOnly cookie. Forms carry the same
 * value in a hidden field; a cross-site form cannot read the cookie, so it
 * cannot produce a matching pair.
 */
const CSRF_COOKIE = 'tkm_csrf'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function middleware(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
  const nonce = btoa(crypto.randomUUID())
  const isDev = process.env.NODE_ENV !== 'production'
  const pathname = request.nextUrl.pathname
  const needsTurnstile = pathname.startsWith('/checkout') || pathname.startsWith('/order')

  const existingCsrf = request.cookies.get(CSRF_COOKIE)?.value
  const csrfToken = existingCsrf && UUID.test(existingCsrf) ? existingCsrf : crypto.randomUUID()

  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}${
      needsTurnstile ? ' https://challenges.cloudflare.com' : ''
    }`,
    isDev ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    needsTurnstile ? 'frame-src https://challenges.cloudflare.com' : "frame-src 'none'",
    `connect-src 'self'${
      needsTurnstile ? ' https://challenges.cloudflare.com' : ''
    }${isDev ? ' ws://127.0.0.1:* ws://localhost:*' : ''}`,
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-request-id', requestId)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('x-csrf-token', csrfToken)
  requestHeaders.set('content-security-policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('x-request-id', requestId)
  response.headers.set('Content-Security-Policy', csp)
  response.cookies.set(CSRF_COOKIE, csrfToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !isDev,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })
  return response
}

export const config = {
  // Skip static assets: they do not need a nonce and middleware costs latency.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
}
