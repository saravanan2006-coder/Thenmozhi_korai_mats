import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { defineConfig, devices } from '@playwright/test'

/**
 * Browser tests run against a production build, because that is the CSP and
 * hydration path visitors get. Locally the web servers are already running, so
 * they are reused; in CI they are started here.
 *
 * The root .env is loaded when present (it is gitignored). In CI the same names
 * arrive as job environment variables.
 */
if (existsSync('.env')) loadEnvFile('.env')

const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000'
const backendURL = process.env.MEDUSA_BACKEND_URL ?? 'http://127.0.0.1:9000'

const childEnv = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
)

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm --filter @tkm/backend dev',
      url: `${backendURL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { ...childEnv, MEDUSA_BACKEND_URL: backendURL },
    },
    {
      command: 'pnpm --filter @tkm/storefront build && pnpm --filter @tkm/storefront start',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        ...childEnv,
        NODE_ENV: 'production',
        MEDUSA_BACKEND_URL: backendURL,
        NEXT_PUBLIC_SITE_URL: baseURL,
      },
    },
  ],
})
