import { NextResponse, type NextRequest } from 'next/server'

/**
 * Per-request correlation id. Logs and audit rows carry it, so a support
 * message can be traced to one request without storing an IP address.
 *
 * A strict Content-Security-Policy is added here in Phase 3 with a per-request
 * nonce; it needs the full page inventory to be correct.
 */
export function middleware(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-request-id', requestId)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('x-request-id', requestId)
  return response
}

export const config = {
  // Skip static assets: they do not need an id and middleware costs latency.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
}
