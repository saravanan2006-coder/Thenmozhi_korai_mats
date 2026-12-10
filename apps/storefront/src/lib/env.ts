import 'server-only'
import { z } from 'zod'

/**
 * Environment validation. Parsed lazily at first use, so `next build` does not
 * need production secrets and a missing value fails at request time with a
 * clear message instead of `undefined` surfacing deep in a fetch call.
 *
 * Never import this from a client component: the module is server-only.
 */
/** Treat an empty string in .env as "not set", not as a valid value. */
const optionalNonEmpty = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
)

const serverEnvSchema = z.object({
  MEDUSA_BACKEND_URL: z.string().url().default('http://127.0.0.1:9000'),
  MEDUSA_PUBLISHABLE_KEY: optionalNonEmpty,
  ORDER_TOKEN_SECRET: optionalNonEmpty,
  TURNSTILE_SECRET_KEY: optionalNonEmpty,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

let cached: ServerEnv | null = null

export function serverEnv(): ServerEnv {
  if (cached) return cached
  const parsed = serverEnvSchema.safeParse(process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid server environment: ${issues}`)
  }
  cached = parsed.data
  return cached
}

/** Public values are inlined at build time; keep this list to non-secrets. */
export const publicEnv = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '',
} as const
