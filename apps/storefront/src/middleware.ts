import { NextResponse, type NextRequest } from 'next/server'

/**
 * Per-request correlation id and Content-Security-Policy.
 *
 * The CSP carries a fresh nonce. Next.js reads it from this header and applies
 * it to its own bootstrap scripts, so `script-src` needs neither 'unsafe-inline'
 * nor a list of chunk hashes. Anything inline we render ourselves (JSON-LD) must
 * carry the same nonce; see components/json-ld.tsx.
 *
 * Deliberate exceptions, both narrow:
 *  - dev only: 'unsafe-eval' for React Refresh, and inline styles for the dev
 *    overlay. Production has neither.
 *  - style-src-attr 'unsafe-inline': next/image emits a style attribute for
 *    `color: transparent` while an image loads. It affects only style
 *    *attributes*, never stylesheets or scripts.
 */
export function middleware(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
  const nonce = btoa(crypto.randomUUID())
  const isDev = process.env.NODE_ENV !== 'production'

  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    isDev ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? ' ws://127.0.0.1:* ws://localhost:*' : ''}`,
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join('; ')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-request-id', requestId)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('content-security-policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('x-request-id', requestId)
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  // Skip static assets: they do not need a nonce and middleware costs latency.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
}
