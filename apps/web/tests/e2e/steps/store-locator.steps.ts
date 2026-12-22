import { expect } from '@playwright/test'
import { Given, Then, When, gotoHydrated } from './fixtures'

Given('I visit the root URL {string}', async ({ page }, path: string) => {
  await gotoHydrated(page, path)
})

Given('I open the store locator at {string}', async ({ page }, isoTime: string) => {
  await gotoHydrated(page, `/en-NL?at=${encodeURIComponent(isoTime)}`)
})

Given(
  'I open the store locator for query {string} at {string}',
  async ({ page }, query: string, isoTime: string) => {
    await gotoHydrated(
      page,
      `/en-NL?q=${encodeURIComponent(query)}&at=${encodeURIComponent(isoTime)}`,
    )
  },
)

Given(
  'I open the store locator for city {string} at {string}',
  async ({ page }, city: string, isoTime: string) => {
    await gotoHydrated(
      page,
      `/en-NL?city=${encodeURIComponent(city)}&at=${encodeURIComponent(isoTime)}`,
    )
  },
)

Given(
  'I use a mobile viewport of {int} by {int} pixels',
  async ({ page }, width: number, height: number) => {
    await page.setViewportSize({ width, height })
  },
)

Given('I track map pin GraphQL requests', async ({ page, e2eState }) => {
  await page.route('**/api/graphql', async (route) => {
    const postData = route.request().postDataJSON() as { query?: string } | null
    if (postData?.query?.includes('GetStoreMapPins')) {
      e2eState.mapPinsRequested = true
    }
    await route.continue()
  })
})

When('I click the {string} pagination button', async ({ page }, label: string) => {
  await page.getByRole('button', { name: label }).click()
})

When('I switch the language to {string}', async ({ page }, localeLabel: string) => {
  await page.getByRole('link', { name: localeLabel, exact: true }).click()
})

When('I submit free-text search {string} with Enter', async ({ page }, query: string) => {
  const searchInput = page.getByRole('combobox', { name: /Search stores/i })
  await searchInput.fill(query)
  await expect(page.getByRole('option').first()).toBeVisible()
  await searchInput.press('Enter')
})

When(
  'I search for {string} and choose the city suggestion {string} via keyboard',
  async ({ page }, query: string, city: string) => {
    const searchInput = page.getByRole('combobox', { name: /Search stores/i })
    await searchInput.fill(query)
    const option = page.getByRole('option', { name: new RegExp(city, 'i') }).first()
    await expect(option).toBeVisible()
    await searchInput.press('ArrowDown')
    await searchInput.press('ArrowUp')
    await searchInput.press('Enter')
  },
)

When('I reset all active filters', async ({ page }) => {
  await page.getByRole('button', { name: /Reset filters/i }).click()
})

When('I open details for store {string}', async ({ page }, storeId: string) => {
  const card = page.locator(`article[data-store-id="${storeId}"]`)
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: /Details/i }).click()
})

When('I press Escape to close the detail dialog', async ({ page }) => {
  await page.keyboard.press('Escape')
})

When(
  'I scroll the page to {int} pixels and zoom the map in and out',
  async ({ page, e2eState }, offsetY: number) => {
    const mapRegion = page.getByRole('region', { name: /Interactive map/i })
    await page.evaluate((y) => window.scrollTo(0, y), offsetY)
    e2eState.scrollBeforeZoom = await page.evaluate(() => window.scrollY)
    await mapRegion.getByRole('button', { name: 'Zoom in' }).click()
    await mapRegion.getByRole('button', { name: 'Zoom out' }).click()
  },
)

When('I click the first map pin', async ({ page }) => {
  await expect(page.locator('.jumbo-map-pin')).toHaveCount(1)
  await page.locator('.jumbo-map-pin').first().click()
})

When('I close the map popup', async ({ page }) => {
  await page.locator('.leaflet-popup-close-button').click()
})

Then('the URL should match {string}', async ({ page }, pattern: string) => {
  await expect(page).toHaveURL(new RegExp(pattern))
})

Then('the main heading should contain {string}', async ({ page }, expected: string) => {
  await expect(page.getByRole('heading', { level: 1 })).toContainText(expected)
})

Then('I should see {string}', async ({ page }, expectedText: string) => {
  await expect(page.getByText(expectedText)).toBeVisible()
})

Then(
  'I should see {int} store cards with name, address, Jumbo website link, and {string} status',
  async ({ page }, count: number, statusLabel: string) => {
    const cards = page.locator('article[data-store-id]')
    await expect(cards).toHaveCount(count)
    const firstCard = cards.first()
    await expect(firstCard.getByRole('heading', { level: 2 })).toBeVisible()
    await expect(firstCard.locator('address')).toBeVisible()
    await expect(firstCard.getByRole('link', { name: /Visit website/i })).toHaveAttribute(
      'href',
      /^https:\/\/www\.jumbo\.com\//,
    )
    await expect(firstCard.getByText(statusLabel)).toBeVisible()
  },
)

Then('the page language should be {string}', async ({ page }, expectedLang: string) => {
  await expect(page.locator('html')).toHaveAttribute('lang', expectedLang)
})

Then(
  'store {string} should show status {string} and {string}',
  async ({ page }, storeId: string, statusLabel: string, nextOpeningText: string) => {
    const card = page.locator(`article[data-store-id="${storeId}"]`)
    await expect(card).toBeVisible()
    await expect(card.getByText(statusLabel)).toBeVisible()
    await expect(card.getByText(nextOpeningText)).toBeVisible()
  },
)

Then('no detail dialog should be open', async ({ page }) => {
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

Then('global facet counts should be hidden while filters are active', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Open now', exact: true })).toBeVisible()
  await expect(page.getByLabel('All types').locator('option', { hasText: '(' })).toHaveCount(0)
})

Then(
  'the detail dialog should display {string} with an opening hours table',
  async ({ page }, storeName: string) => {
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { level: 2 })).toContainText(storeName)
    await expect(dialog.getByRole('table')).toBeVisible()
  },
)

Then(
  'the detail dialog should list facilities {string} and {string}',
  async ({ page }, firstFacility: string, secondFacility: string) => {
    const dialog = page.locator('dialog[open]')
    await expect(dialog.getByText(firstFacility)).toBeVisible()
    await expect(dialog.getByText(secondFacility)).toBeVisible()
  },
)

Then('the detail dialog should be hidden', async ({ page }) => {
  await expect(page.locator('dialog[open]')).toBeHidden()
})

Then('store {string} should have a highlighted selection ring', async ({ page }, storeId: string) => {
  await expect(page.locator(`article[data-store-id="${storeId}"]`)).toHaveClass(/ring-jumbo-yellow/)
})

Then(
  'store {string} should not have a highlighted selection ring',
  async ({ page }, storeId: string) => {
    await expect(page.locator(`article[data-store-id="${storeId}"]`)).not.toHaveClass(
      /ring-jumbo-yellow/,
    )
  },
)

Then(
  'the interactive map should be visible with {string}',
  async ({ page }, pinCountLabel: string) => {
    const mapRegion = page.getByRole('region', { name: /Interactive map/i })
    await expect(mapRegion).toBeVisible()
    await expect(mapRegion.getByText(pinCountLabel)).toBeVisible()
    await expect(page.locator('.leaflet-container')).toBeVisible()
  },
)

Then('the page vertical scroll position should remain unchanged', async ({ page, e2eState }) => {
  const scrollAfter = await page.evaluate(() => window.scrollY)
  expect(scrollAfter).toBe(e2eState.scrollBeforeZoom)
})

Then('the {string} view button should be active', async ({ page }, label: string) => {
  await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

Then('the interactive map should not be rendered', async ({ page }) => {
  await expect(page.getByRole('region', { name: /Interactive map/i })).toHaveCount(0)
})

Then('no map pin GraphQL requests should have been sent', async ({ e2eState }) => {
  expect(e2eState.mapPinsRequested).toBe(false)
})

When('I navigate to {string}', async ({ page }, url: string) => {
  await gotoHydrated(page, url)
})

When('I navigate back in the browser', async ({ page }) => {
  await page.goBack({ waitUntil: 'networkidle' })
})

Then('the URL should not contain {string}', async ({ page }, forbidden: string) => {
  await expect(page).not.toHaveURL(new RegExp(forbidden))
})

Then('I should see the empty results heading {string}', async ({ page }, headingText: string) => {
  await expect(page.getByRole('heading', { name: headingText })).toBeVisible()
})

Given('I delay map pin GraphQL responses until released', async ({ page, e2eState }) => {
  await page.route('**/api/graphql', async (route) => {
    const postData = route.request().postDataJSON() as { query?: string } | null
    if (postData?.query?.includes('GetStoreMapPins')) {
      await new Promise<void>((resolve) => {
        e2eState.releaseDelayedMapPins = resolve
      })
    }
    await route.continue()
  })
})

When('I click {string} on store {string}', async ({ page }, label: string, storeId: string) => {
  const card = page.locator(`article[data-store-id="${storeId}"]`)
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: new RegExp(label, 'i') }).click()
})

When('I wait for the Leaflet map container to initialize', async ({ page }) => {
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.getByText('Loading interactive map...')).toBeHidden()
})

When('I release the delayed map pin GraphQL response', async ({ e2eState }) => {
  expect(e2eState.releaseDelayedMapPins).not.toBeNull()
  e2eState.releaseDelayedMapPins?.()
  e2eState.releaseDelayedMapPins = null
})

Then('the map popup should be open with {string}', async ({ page }, expectedTitle: string) => {
  const popup = page.locator('.leaflet-popup-content')
  await expect(popup).toBeVisible()
  await expect(popup).toContainText(expectedTitle)
})

Then('no map popup should be open', async ({ page }) => {
  await expect(page.locator('.leaflet-popup-content')).toHaveCount(0)
})

Then(
  'store {string} should show unknown hours {string} and not {string}',
  async ({ page }, storeId: string, unknownLabel: string, closedLabel: string) => {
    const card = page.locator(`article[data-store-id="${storeId}"]`)
    await expect(card).toBeVisible()
    await expect(card.getByText(unknownLabel)).toBeVisible()
    await expect(card.getByText(closedLabel, { exact: true })).toHaveCount(0)
  },
)

Then('the first map pin should have unknown status styling', async ({ page }) => {
  const pin = page.locator('.jumbo-map-pin').first()
  await expect(pin).toBeVisible()
  await expect(pin).toHaveClass(/jumbo-map-pin--unknown/)
  await expect(pin).not.toHaveClass(/jumbo-map-pin--closed/)
})

Then(
  'the detail dialog should show unknown hours {string} without a 7-day closed table',
  async ({ page }, unknownLabel: string) => {
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(unknownLabel).first()).toBeVisible()
    await expect(dialog.getByRole('table')).toHaveCount(0)
  },
)
