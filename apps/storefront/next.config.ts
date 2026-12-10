import type { NextConfig } from 'next'

/**
 * Security headers live here so they also apply to static assets, which never
 * pass through middleware. A Content-Security-Policy is deliberately absent:
 * it needs a per-request nonce and lands with the design system in Phase 3.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
  // HSTS is only meaningful over HTTPS; harmless on localhost.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
]

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Build one self-contained folder for the Docker image in Phase 8.
  output: 'standalone',
  // Shared TypeScript is imported as source; Next compiles it with the app.
  transpilePackages: ['@tkm/shared'],
  images: {
    formats: ['image/avif', 'image/webp'],
    // Remote hosts are added in Phase 3 when R2 is provisioned.
    remotePatterns: [],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
