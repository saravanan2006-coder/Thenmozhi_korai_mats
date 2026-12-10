import { NextResponse } from 'next/server'

/** Liveness probe for the load balancer and uptime checks. No secrets, no DB. */
export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'storefront',
      time: new Date().toISOString(),
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
