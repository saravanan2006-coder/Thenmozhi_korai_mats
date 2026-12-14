import { expect, test } from '@playwright/test'

test('shop lists the seeded catalogue and filters by size', async ({ page }) => {
  await page.goto('/shop')

  await expect(page.getByRole('heading', { level: 1, name: 'Korai mats' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(6)

  await page.getByLabel('Size', { exact: true }).selectOption({ label: '3 x 6 ft' })
  await page.getByRole('button', { name: 'Apply' }).click()

  await expect(page).toHaveURL(/size=3\+x\+6\+ft/)
  await expect(page.getByText(/mats? match these filters/)).toBeVisible()

  // A known mat has a 3 x 6 ft variant. Its price table must show server data.
  await page.getByRole('heading', { level: 3 }).first().getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Size' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Price' })).toBeVisible()
  await expect(page.getByText(/₹[\d,]+/).first()).toBeVisible()
})

test('a search with no matches offers a clear way back', async ({ page }) => {
  await page.goto('/shop')

  await page.getByLabel('Search').fill('zzzz-no-such-mat')
  await page.getByRole('button', { name: 'Apply' }).click()

  await expect(page.getByText('No mats match these filters.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Clear filters' }).first()).toBeVisible()
})

test('a product page publishes honest structured data', async ({ page }) => {
  await page.goto('/shop')
  await page.getByRole('heading', { level: 3 }).first().getByRole('link').click()

  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent()
  expect(jsonLd).toBeTruthy()

  const data = JSON.parse(jsonLd!) as Record<string, unknown>
  expect(data['@type']).toBe('Product')
  expect(typeof data.name).toBe('string')

  const offers = data.offers as Record<string, unknown>
  expect(offers.priceCurrency).toBe('INR')
  expect(offers.price).toMatch(/^\d+\.\d{2}$/)
})
