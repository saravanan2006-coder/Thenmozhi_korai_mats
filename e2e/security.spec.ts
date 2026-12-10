import { expect, test } from '@playwright/test'

test.describe('security headers and CSP nonce', () => {
  test('serves a strict CSP and the expected headers', async ({ page }) => {
    const response = await page.goto('/')
    expect(response).not.toBeNull()
    const headers = response!.headers()

    const csp = headers['content-security-policy']
    expect(csp, 'Content-Security-Policy header is missing').toBeTruthy()

    const directives = Object.fromEntries(
      csp!.split(';').map((directive) => {
        const [name, ...values] = directive.trim().split(/\s+/)
        return [name, values.join(' ')]
      }),
    )

    expect(directives['default-src']).toBe("'self'")
    expect(directives['object-src']).toBe("'none'")
    expect(directives['frame-ancestors']).toBe("'none'")
    expect(directives['base-uri']).toBe("'self'")
    expect(directives['form-action']).toBe("'self'")

    const scriptSrc = directives['script-src'] ?? ''
    expect(scriptSrc).toMatch(/'nonce-[A-Za-z0-9+/=]+'/)
    expect(scriptSrc).toContain("'strict-dynamic'")
    expect(scriptSrc, 'script-src must not allow inline scripts').not.toContain("'unsafe-inline'")
    expect(scriptSrc, 'production must not allow eval').not.toContain("'unsafe-eval'")

    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['strict-transport-security']).toContain('max-age=31536000')
    expect(headers['x-powered-by']).toBeUndefined()
    expect(headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
  })

  test('every script tag carries the request nonce', async ({ page }) => {
    await page.goto('/')

    const scripts = await page.evaluate(() =>
      Array.from(document.scripts).map((script) => ({
        src: script.src,
        // Use the property, not the attribute: browsers blank the attribute to
        // stop CSS selectors exfiltrating the nonce.
        nonce: script.nonce,
      })),
    )

    expect(scripts.length).toBeGreaterThan(0)
    const missing = scripts.filter((script) => script.nonce === '')
    expect(
      missing.map((script) => script.src || 'inline script'),
      'scripts without a CSP nonce will be blocked',
    ).toEqual([])
  })

  test('the sitemap and robots rules match the environment', async ({ request }) => {
    const robots = await request.get('/robots.txt')
    expect(robots.ok()).toBeTruthy()
    const body = await robots.text()
    // Tests run a production build, so indexing is allowed but private paths are not.
    expect(body).toContain('Disallow: /api/')
    expect(body).toContain('Sitemap:')
  })
})
