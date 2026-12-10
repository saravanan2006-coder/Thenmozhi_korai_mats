import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('home page: content, keyboard access, contrast and console health', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Mats sized for your room',
  )

  // The skip link is the first tab stop and becomes visible on focus.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()

  // Orange primary CTA carries deep navy text. Never white.
  const cta = page.locator('main').getByRole('link', { name: 'Shop mats' }).first()
  const colours = await cta.evaluate((element) => {
    const style = getComputedStyle(element)
    return { text: style.color, background: style.backgroundColor }
  })
  expect(colours.background).toBe('rgb(255, 122, 26)')
  expect(colours.text).toBe('rgb(16, 38, 63)')

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  )
  expect(
    serious.map((violation) => ({ id: violation.id, nodes: violation.nodes.length })),
  ).toEqual([])

  expect(consoleErrors).toEqual([])
})
