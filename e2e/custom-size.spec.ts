import { expect, test } from '@playwright/test'

test('prices a size from the selected mat rate on the server', async ({ page }) => {
  await page.goto('/custom-size?width=120&length=180&mat=natural-weave-floor-mat')

  await expect(page.getByRole('heading', { name: 'Your quote' })).toBeVisible()
  await expect(page.getByText('23.25 square feet')).toBeVisible()
  await expect(page.getByText(/Rate for Natural Weave Floor Mat/)).toBeVisible()
  await expect(page.getByText('₹10,463')).toBeVisible()

  // The mat selector is part of the GET form, so changing it changes the rate.
  await page.getByLabel('Which mat?').selectOption('coffee-runner-mat')
  await page.getByRole('button', { name: 'Calculate price' }).click()
  await expect(page).toHaveURL(/mat=coffee-runner-mat/)
  await expect(page.getByText(/Rate for Coffee Runner Mat/)).toBeVisible()
  await expect(page.getByText('₹9,300')).toBeVisible()
})

test('accepts 6 x 4 ft in either orientation and rejects anything larger', async ({ page }) => {
  await page.goto('/custom-size?width=183&length=122')
  await expect(page.getByRole('heading', { name: 'Your quote' })).toBeVisible()

  await page.goto('/custom-size?width=122&length=183')
  await expect(page.getByRole('heading', { name: 'Your quote' })).toBeVisible()

  await page.goto('/custom-size?width=183&length=183')
  await expect(page.getByRole('alert').filter({ hasText: /shorter side.*122 cm/i })).toBeVisible()
})

test('rejects a measurement below the minimum with a clear message', async ({ page }) => {
  await page.goto('/custom-size?width=20&length=180')
  await expect(page.getByRole('alert').filter({ hasText: 'Width must be at least 40 cm.' })).toBeVisible()
})

test('rejects a size above 6 x 4 ft instead of quoting it', async ({ page }) => {
  await page.goto('/custom-size?width=130&length=180')
  await expect(page.getByRole('alert').filter({ hasText: /shorter side.*122 cm/i })).toBeVisible()
})
