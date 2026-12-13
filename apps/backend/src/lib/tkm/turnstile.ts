/**
 * Cloudflare Turnstile verification.
 *
 * Turnstile is checked on the server for every checkout and UPI proof. The token
 * is single-use and tied to the site key, so a bot cannot reuse one.
 *
 * The two well-known test secrets always pass. We short-circuit them outside
 * production so local development and E2E do not depend on reaching Cloudflare.
 * In production a test secret is treated as a configuration error: it would
 * silently disable the bot check.
 */
const TEST_SECRETS = new Set([
  process.env.TURNSTILE_TEST_SECRET_ALWAYS_PASS ?? '1x0000000000000000000000000000000AA',
])

export interface TurnstileResult {
  success: boolean
  errorCodes: string[]
}

export async function verifyTurnstile(
  token: string,
  remoteIp?: string,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    return { success: false, errorCodes: ['turnstile-not-configured'] }
  }

  const isProduction = process.env.NODE_ENV === 'production'
  if (TEST_SECRETS.has(secret)) {
    if (isProduction) {
      return { success: false, errorCodes: ['test-secret-in-production'] }
    }
    // Documented always-pass test secret; no network needed in development.
    return { success: token.length > 0, errorCodes: [] }
  }

  const body = new URLSearchParams({ secret, response: token })
  if (remoteIp) body.set('remoteip', remoteIp)

  try {
    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5_000),
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
      },
    )
    if (!response.ok) return { success: false, errorCodes: ['turnstile-unreachable'] }
    const data = (await response.json()) as {
      success?: boolean
      'error-codes'?: string[]
    }
    return {
      success: data.success === true,
      errorCodes: Array.isArray(data['error-codes']) ? data['error-codes'] : [],
    }
  } catch {
    // Fail closed: a network error must never let a checkout through unchecked.
    return { success: false, errorCodes: ['turnstile-unreachable'] }
  }
}
