import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'
import { Given, Then, When } from './fixtures'

Given('the GraphQL BFF returns 502 errors until recovery', async ({ page, e2eState }) => {
  await expect(page.locator('article[data-store-id]').first()).toBeVisible()
  e2eState.simulateGraphqlError = true

  await page.route('**/api/graphql', async (route) => {
    if (e2eState.simulateGraphqlError) {
      await route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({ statusMessage: 'Simulated upstream error' }),
      })
      return
    }
    await route.continue()
  })
})

Given('reduced motion is enabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

When(
  'I send an unallowlisted GraphQL query {string} to {string}',
  async ({ request, e2eState }, query: string, endpoint: string) => {
    const response = await request.post(endpoint, { data: { query } })
    e2eState.lastBffStatus = response.status()
  },
)

When('I click the {string} filter button', async ({ page }, label: string) => {
  await page.getByRole('button', { name: label }).click()
})

When(
  'the GraphQL BFF recovers and I click {string}',
  async ({ page, e2eState }, retryLabel: string) => {
    e2eState.simulateGraphqlError = false
    const gridAlert = page.getByRole('alert').filter({
      hasText: "We couldn't load the stores right now",
    })
    await gridAlert.getByRole('button', { name: retryLabel }).click()
  },
)

When(
  'I select {string} items per page and switch to {string} view',
  async ({ page }, perPage: string, viewLabel: string) => {
    await page.getByLabel('Per page').selectOption(perPage)
    await expect(page.locator('article[data-store-id]')).toHaveCount(Number.parseInt(perPage, 10))
    await page.getByRole('button', { name: viewLabel, exact: true }).click()
    await expect(page.getByRole('button', { name: viewLabel, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
)

When('I reload the page', async ({ page }) => {
  await page.reload({ waitUntil: 'domcontentloaded' })
})

When('I switch to {string} view', async ({ page }, viewLabel: string) => {
  const button = page.getByRole('button', { name: viewLabel, exact: true })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(page.locator('article[data-store-id]').first()).toBeVisible()
})

When('I open details for the first visible store', async ({ page }) => {
  await page.locator('article[data-store-id]').first().getByRole('button', { name: /Details/i }).click()
  await expect(page.locator('dialog[open]')).toBeVisible()
})

When('I open search suggestions for {string}', async ({ page }, query: string) => {
  const searchInput = page.getByRole('combobox', { name: /Search stores/i })
  await searchInput.fill(query)
  await expect(page.getByRole('option').first()).toBeVisible()
})

Then('the split view with interactive map should have zero WCAG 2.1 AA accessibility violations', async ({ page }) => {
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.getByText('Loading interactive map...')).toBeHidden()
  const splitAudit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(splitAudit.violations).toEqual([])
})

Then('the open combobox suggestions should have zero WCAG 2.1 AA accessibility violations', async ({ page }) => {
  const comboboxAudit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(comboboxAudit.violations).toEqual([])
  await page.keyboard.press('Escape')
})

Then('the BFF response status should be {int}', async ({ e2eState }, statusCode: number) => {
  expect(e2eState.lastBffStatus).toBe(statusCode)
})

Then('error alerts should be shown for both the store grid and the map', async ({ page }) => {
  const gridAlert = page.getByRole('alert').filter({
    hasText: "We couldn't load the stores right now",
  })
  const mapAlert = page.getByRole('alert').filter({
    hasText: "Couldn't load store pins on the map.",
  })
  await expect(gridAlert).toBeVisible()
  await expect(mapAlert).toBeVisible()
})

Then('stale toolbar text {string} should be hidden', async ({ page }, text: string) => {
  await expect(page.getByText(text)).toHaveCount(0)
})

Then(
  'the store grid and map error alerts should disappear and stores should be visible',
  async ({ page }) => {
    const gridAlert = page.getByRole('alert').filter({
      hasText: "We couldn't load the stores right now",
    })
    const mapAlert = page.getByRole('alert').filter({
      hasText: "Couldn't load store pins on the map.",
    })
    await expect(gridAlert).toBeHidden()
    await expect(mapAlert).toBeHidden()
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()
  },
)

Then('I should see {int} store cards', async ({ page }, count: number) => {
  await expect(page.locator('article[data-store-id]')).toHaveCount(count)
})

Then(
  'the URL should not contain {string} or {string}',
  async ({ page }, firstParam: string, secondParam: string) => {
    expect(page.url()).not.toContain(firstParam)
    expect(page.url()).not.toContain(secondParam)
  },
)

Then(
  'the reloaded SSR page should immediately show {int} store cards in {string} view without a map',
  async ({ page }, count: number, viewLabel: string) => {
    await expect(page.locator('article[data-store-id]')).toHaveCount(count)
    await expect(page.getByRole('button', { name: viewLabel, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('region', { name: /Interactive map/i })).toHaveCount(0)
  },
)

Then('the main view should have zero WCAG 2.1 AA accessibility violations', async ({ page }) => {
  const mainAudit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(mainAudit.violations).toEqual([])
})

Then(
  'the open detail dialog should have zero WCAG 2.1 AA accessibility violations',
  async ({ page }) => {
    const dialogAudit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(dialogAudit.violations).toEqual([])
  },
)
