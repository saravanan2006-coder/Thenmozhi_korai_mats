import path from 'node:path'
import { defineConfig, loadEnv } from '@medusajs/framework/utils'

// One .env at the repository root, shared by the backend and the storefront.
// When Medusa runs from apps/backend, the root is two levels up.
loadEnv(process.env.NODE_ENV || 'development', path.resolve(process.cwd(), '../..'))

const isProduction = process.env.NODE_ENV === 'production'

function requireSecret(name: string): string {
  const value = process.env[name]
  if (isProduction) {
    if (!value || value.length < 32) {
      // Refuse to boot with a weak or missing secret in production. A default
      // like "supersecret" would let anyone forge an admin session.
      throw new Error(`${name} must be set to at least 32 characters in production`)
    }
    return value
  }
  return value ?? 'dev_only_insecure_secret_change_me_please_32'
}

export default defineConfig({
  modules: [
    {
      // Keep Medusa's own manual provider (stock-location fulfilment) and add
      // our zone-priced provider. The provider reads `shipping_zone` on every
      // cart refresh, so a fee change in the database applies immediately.
      resolve: '@medusajs/medusa/fulfillment',
      options: {
        providers: [
          { resolve: '@medusajs/medusa/fulfillment-manual', id: 'manual' },
          { resolve: './src/modules/tkm-shipping', id: 'tkm-shipping' },
        ],
      },
    },
  ],
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    // Redis is optional locally (Medusa falls back to in-memory), required in
    // production for sessions, locks and the event bus.
    redisUrl: process.env.REDIS_URL,
    http: {
      // The browser talks to the storefront, never directly to Medusa, but
      // CORS is still locked to known origins rather than left at '*'.
      storeCors: process.env.STORE_CORS ?? 'http://localhost:3000',
      adminCors: process.env.ADMIN_CORS ?? 'http://localhost:3000,http://localhost:9000',
      authCors: process.env.AUTH_CORS ?? 'http://localhost:3000,http://localhost:9000',
      jwtSecret: requireSecret('JWT_SECRET'),
      cookieSecret: requireSecret('COOKIE_SECRET'),
    },
  },
  admin: {
    // Set MEDUSA_DISABLE_ADMIN=true to build a backend image without the admin
    // UI (e.g. a read-only API node). The owner's dashboard needs it enabled.
    disable: process.env.MEDUSA_DISABLE_ADMIN === 'true',
  },
})
