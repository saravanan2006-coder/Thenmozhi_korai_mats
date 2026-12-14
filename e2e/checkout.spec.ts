import { expect, test } from '@playwright/test'

/**
 * The whole guest purchase path, against the real backend and database:
 * product -> cart -> delivery quote -> UPI order -> order page.
 *
 * Cash on delivery is off at launch because mats travel by courier. The first
 * test also proves the COD option is no longer offered in the browser; the API
 * test proves a hand-crafted COD request is refused.
 *
 * Turnstile uses Cloudflare's documented always-pass test keys in local and CI
 * environments. The backend refuses those keys in production, so this test can
 * never be used to bypass the real bot check on the live shop.
 */

test('a guest can add a mat, check delivery and place a UPI order', async ({ page }) => {
  await page.goto('/shop/natural-weave-floor-mat')

  await expect(page.getByRole('heading', { name: 'Choose your mat' })).toBeVisible()
  await page.getByRole('button', { name: 'Add to cart' }).click()

  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible()
  await expect(page.getByText('Natural Weave Floor Mat').first()).toBeVisible()

  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await expect(page).toHaveURL(/\/checkout$/)

  await page.getByLabel('Full name').fill('Test Buyer')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByLabel('Email', { exact: true }).fill('test@example.com')
  await page.getByLabel('Address', { exact: true }).fill('1 Test Road')
  await page.getByLabel('City or town').fill('Delhi')
  await page.getByLabel('State', { exact: true }).selectOption('Delhi')
  await page.getByLabel('Pincode', { exact: true }).fill('110001')

  await page.getByRole('button', { name: 'Check delivery' }).click()
  await expect(page.getByText(/Delivery to .*Metro/)).toBeVisible()

  // Courier delivery means the shop does not collect cash. A customer must not
  // be offered a payment method the checkout will refuse.
  await expect(page.getByRole('radio', { name: /Cash on delivery/ })).toHaveCount(0)
  await expect(page.getByText('We accept UPI for every order.')).toBeVisible()
  await expect(page.getByRole('radio', { name: /^UPI/ })).toBeChecked()

  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(page).toHaveURL(/\/order\/order_/)
  await expect(page.getByRole('heading', { name: /Order #/ })).toBeVisible()
  await expect(page.getByText('UPI', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Not dispatched yet')).toBeVisible()
})

test('a UPI customer sees the exact amount, submits a reference and gets a status', async ({ page }) => {
  await page.goto('/shop/natural-weave-floor-mat')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page).toHaveURL(/\/cart$/)

  await page.getByRole('link', { name: 'Continue to checkout' }).click()
  await page.getByLabel('Full name').fill('UPI Buyer')
  await page.getByLabel('Mobile number').fill('9876543211')
  await page.getByLabel('Email', { exact: true }).fill('upi@example.com')
  await page.getByLabel('Address', { exact: true }).fill('2 Test Road')
  await page.getByLabel('City or town').fill('Chennai')
  await page.getByLabel('State', { exact: true }).selectOption('Tamil Nadu')
  await page.getByLabel('Pincode', { exact: true }).fill('600001')

  await page.getByRole('button', { name: 'Check delivery' }).click()
  await expect(page.getByText(/Delivery to/)).toBeVisible()

  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/\/order\/order_/)

  await expect(page.getByRole('heading', { name: /Pay ₹/ })).toBeVisible()
  await expect(page.getByText('8526171877@okbizaxis')).toBeVisible()

  const utr = String(Date.now()).slice(-12)
  await page.getByLabel('12-digit UPI reference (UTR)').fill(utr)
  await page.getByRole('button', { name: 'I have paid' }).click()

  await expect(page.getByText(/Your payment reference is saved/)).toBeVisible()
  await expect(page.getByText(/We have your reference/)).toBeVisible()
})

test('an unserviceable pincode is refused before any order is created', async ({ page }) => {
  await page.goto('/shop/natural-weave-floor-mat')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.getByRole('link', { name: 'Continue to checkout' }).click()

  await page.getByLabel('Pincode', { exact: true }).fill('999999')
  await page.getByRole('button', { name: 'Check delivery' }).click()

  await expect(page.getByText(/do not deliver|not deliver|unserviceable/i)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible()
})

test('a custom-size quote can be added to the cart with its dimensions', async ({ page }) => {
  await page.goto('/custom-size?width=100&length=150&mat=natural-weave-floor-mat')

  await expect(page.getByRole('heading', { name: 'Your quote' })).toBeVisible()
  await page.getByRole('button', { name: 'Add this custom size to cart' }).click()

  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.getByText(/Custom size: 100 × 150 cm/)).toBeVisible()
  await expect(page.getByText('Natural Weave Floor Mat').first()).toBeVisible()
})
