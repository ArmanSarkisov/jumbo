import { expect } from '@playwright/test'
import { Given, Then, When } from './fixtures'

Given(
  'the virtual clock is installed at {string} with live GraphQL time syncing',
  async ({ page, e2eState }, startIso: string) => {
    await page.clock.install({ time: new Date(startIso) })

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as {
        query?: string
        variables?: Record<string, unknown>
      } | null
      const query = postData?.query ?? ''

      if (query.includes('query GetStores')) {
        if (e2eState.trackGetStores) {
          e2eState.liveGetStoresCalls += 1
        }
        const currentIso = await page.evaluate(() => new Date().toISOString())
        const modifiedBody = {
          ...postData,
          variables: { ...(postData?.variables ?? {}), at: currentIso },
        }
        await route.continue({ postData: JSON.stringify(modifiedBody) })
        return
      }

      await route.continue()
    })
  },
)

Given(
  'the virtual clock is installed at {string} with delayed GraphQL refreshes after {string}',
  async ({ page, e2eState }, startIso: string, delayThresholdIso: string) => {
    await page.clock.install({ time: new Date(startIso) })

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as {
        query?: string
        variables?: Record<string, unknown>
      } | null
      const query = postData?.query ?? ''

      if (query.includes('query GetStores')) {
        e2eState.refreshCount += 1
        const currentIso = await page.evaluate(() => new Date().toISOString())
        if (currentIso >= delayThresholdIso) {
          await new Promise<void>((resolve) => {
            e2eState.releaseDelayedRefresh = resolve
          })
        }
        const modifiedBody = {
          ...postData,
          variables: { ...(postData?.variables ?? {}), at: currentIso },
        }
        await route.continue({ postData: JSON.stringify(modifiedBody) })
        return
      }

      await route.continue()
    })
  },
)

Given(
  'the virtual clock is installed at {string} counting GetStores requests',
  async ({ page, e2eState }, startIso: string) => {
    await page.clock.install({ time: new Date(startIso) })

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as { query?: string } | null
      if (e2eState.trackGetStores && postData?.query?.includes('query GetStores')) {
        e2eState.liveGetStoresCalls += 1
      }
      await route.continue()
    })
  },
)

When(
  'I open {string} and begin tracking live search requests',
  async ({ page, e2eState }, path: string) => {
    await page.goto(path, { waitUntil: 'networkidle' })
    e2eState.trackGetStores = true
  },
)

When(
  'I open {string} and enable the {string} filter',
  async ({ page }, path: string, filterLabel: string) => {
    await page.goto(path, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: new RegExp(filterLabel, 'i') }).click()
  },
)

When(
  'I open {string} and arm idle search request tracking',
  async ({ page, e2eState }, path: string) => {
    await page.goto(path, { waitUntil: 'networkidle' })
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()
    e2eState.trackGetStores = true
  },
)

When('I open the map popup and detail dialog for store {string}', async ({ page }, storeId: string) => {
  await page.locator('.jumbo-map-pin').first().click()
  await expect(page.locator('.leaflet-popup-content')).toBeVisible()
  const card = page.locator(`article[data-store-id="${storeId}"]`)
  await card.getByRole('button', { name: /Details/i }).click()
  await expect(page.locator('dialog[open]')).toBeVisible()
})

When('I pause the virtual clock at {string}', async ({ page }, isoTime: string) => {
  await page.clock.pauseAt(new Date(isoTime))
})

When('I advance the virtual clock by {int} milliseconds', async ({ page }, durationMs: number) => {
  await page.clock.runFor(durationMs)
})

When('I release the delayed GraphQL refresh', async ({ e2eState }) => {
  expect(e2eState.refreshCount).toBeGreaterThanOrEqual(2)
  e2eState.releaseDelayedRefresh?.()
})

Then(
  'store {string} card, map popup, and open detail dialog should all show {string}',
  async ({ page }, storeId: string, statusLabel: string) => {
    await expect(page.locator('dialog[open]').getByText(statusLabel)).toBeVisible()
    await expect(page.locator(`article[data-store-id="${storeId}"]`).getByText(statusLabel)).toBeVisible()
    await expect(page.locator('.leaflet-popup-content').getByText(statusLabel)).toBeVisible()
  },
)

Then(
  'store {string} card, map popup, and open detail dialog should all show {string} and {string}',
  async ({ page }, storeId: string, statusLabel: string, nextOpeningText: string) => {
    const dialog = page.locator('dialog[open]')
    const card = page.locator(`article[data-store-id="${storeId}"]`)
    const popup = page.locator('.leaflet-popup-content')

    await expect(dialog.getByText(statusLabel)).toBeVisible()
    await expect(dialog.getByText(nextOpeningText)).toBeVisible()
    await expect(card.getByText(statusLabel)).toBeVisible()
    await expect(card.getByText(nextOpeningText)).toBeVisible()
    await expect(popup.getByText(statusLabel)).toBeVisible()
    await expect(popup.getByText(nextOpeningText)).toBeVisible()
  },
)

Then('zero live GetStores GraphQL requests should have been sent', async ({ e2eState }) => {
  expect(e2eState.liveGetStoresCalls).toBe(0)
})

Then('the open detail dialog should show {string}', async ({ page }, expectedText: string) => {
  const dialog = page.locator('dialog[open]')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText(expectedText)).toBeVisible()
})

Then('store card {string} should be hidden from the filtered list', async ({ page }, storeId: string) => {
  await expect(page.locator(`article[data-store-id="${storeId}"]`)).toHaveCount(0)
})

Then(
  'the open detail dialog should remain visible with {string} and {string}',
  async ({ page }, statusLabel: string, nextOpeningText: string) => {
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(statusLabel)).toBeVisible()
    await expect(dialog.getByText(nextOpeningText)).toBeVisible()
  },
)

Then(
  'store card {string} should remain hidden and the detail dialog should stay visible',
  async ({ page }, storeId: string) => {
    await expect(page.locator(`article[data-store-id="${storeId}"]`)).toHaveCount(0)
    await expect(page.locator('dialog[open]')).toBeVisible()
  },
)
