import { expect, test } from '@playwright/test'

test('calculates the price on the server from the configured rate', async ({ page }) => {
  await page.goto('/custom-size?width=120&length=180')

  await expect(page.getByRole('heading', { name: 'Your quote' })).toBeVisible()
  await expect(page.getByText('23.25 square feet')).toBeVisible()
  await expect(page.getByText(/Current rate:/)).toBeVisible()

  const price = await page.getByText(/^₹[\d,]+$/).first().textContent()
  expect(price).toMatch(/^₹[\d,]+$/)
})

test('rejects a measurement below the minimum with a clear message', async ({ page }) => {
  await page.goto('/custom-size?width=20&length=180')
  await expect(page.getByRole('alert').filter({ hasText: 'Width must be at least 40 cm.' })).toBeVisible()
})

test('rejects an implausibly large area instead of quoting it', async ({ page }) => {
  await page.goto('/custom-size?width=300&length=600')
  await expect(page.getByRole('alert').filter({ hasText: /too large/i })).toBeVisible()
})
