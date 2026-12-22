import { expect, type Page, type Route } from '@playwright/test'
import { Given, Then, When } from './fixtures'

async function fulfillSynchronizedGraphqlRoute(
  page: Page,
  route: Route,
  postData: { query?: string; variables?: Record<string, unknown> } | null,
) {
  const query = postData?.query ?? ''
  const currentIso = await page.evaluate(() => new Date().toISOString())

  if (query.includes('query GetStoreOpeningIndex')) {
    const response = await route.fetch()
    const json = (await response.json()) as {
      data?: { storeOpeningIndex?: { serverTime?: string } }
    }
    if (json.data?.storeOpeningIndex) {
      json.data.storeOpeningIndex.serverTime = currentIso
    }
    await route.fulfill({
      response,
      contentType: 'application/json',
      body: JSON.stringify(json),
    })
    return
  }

  if (
    query.includes('query GetStores') ||
    query.includes('query GetStoreFilterFacets') ||
    query.includes('query GetStoreMapPins') ||
    query.includes('query GetStoreById')
  ) {
    const modifiedBody = {
      ...postData,
      variables: { ...(postData?.variables ?? {}), at: currentIso },
    }
    await route.continue({ postData: JSON.stringify(modifiedBody) })
    return
  }

  await route.continue()
}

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

      if (query.includes('query GetStores') && e2eState.trackGetStores) {
        e2eState.liveGetStoresCalls += 1
      }

      await fulfillSynchronizedGraphqlRoute(page, route, postData)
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
      }

      await fulfillSynchronizedGraphqlRoute(page, route, postData)
    })
  },
)

Given(
  'the virtual clock is installed at {string} counting GetStores requests',
  async ({ page, e2eState }, startIso: string) => {
    await page.clock.install({ time: new Date(startIso) })

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as {
        query?: string
        variables?: Record<string, unknown>
      } | null
      if (e2eState.trackGetStores && postData?.query?.includes('query GetStores')) {
        e2eState.liveGetStoresCalls += 1
      }
      await fulfillSynchronizedGraphqlRoute(page, route, postData)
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

Given(
  'independent browser clock at {string} and server clock at {string}',
  async ({ page, e2eState }, browserIso: string, serverIso: string) => {
    e2eState.serverClockMs = Date.parse(serverIso)
    await page.clock.install({ time: new Date(browserIso) })

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as {
        query?: string
        variables?: Record<string, unknown>
      } | null
      const query = postData?.query ?? ''
      const serverIsoNow = new Date(e2eState.serverClockMs ?? Date.parse(serverIso)).toISOString()

      if (e2eState.trackGetStores && query.includes('query GetStores')) {
        e2eState.liveGetStoresCalls += 1
      }
      if (e2eState.trackGetStores && query.includes('query GetStoreMapPins')) {
        e2eState.liveGetMapPinsCalls += 1
      }

      if (query.includes('query GetStoreOpeningIndex')) {
        const response = await route.fetch()
        const json = (await response.json()) as {
          data?: { storeOpeningIndex?: { serverTime?: string } }
        }
        if (json.data?.storeOpeningIndex) {
          json.data.storeOpeningIndex.serverTime = serverIsoNow
        }
        await route.fulfill({
          response,
          contentType: 'application/json',
          body: JSON.stringify(json),
        })
        return
      }

      if (
        query.includes('query GetStores') ||
        query.includes('query GetStoreFilterFacets') ||
        query.includes('query GetStoreMapPins') ||
        query.includes('query GetStoreById')
      ) {
        const existingAt = postData?.variables?.at
        const modifiedBody = {
          ...postData,
          variables: {
            ...(postData?.variables ?? {}),
            at: existingAt ?? serverIsoNow,
          },
        }
        await route.continue({ postData: JSON.stringify(modifiedBody) })
        return
      }

      await route.continue()
    })
  },
)

When(
  'I enter live mode on {string} from frozen snapshot {string}',
  async ({ page, e2eState }, targetPath: string, frozenIso: string) => {
    const separator = targetPath.includes('?') ? '&' : '?'
    await page.goto(`${targetPath}${separator}at=${encodeURIComponent(frozenIso)}`, {
      waitUntil: 'networkidle',
    })

    const liveStoresResponse = page.waitForResponse((res) => {
      if (!res.url().includes('/api/graphql')) return false
      const body = res.request().postDataJSON() as { query?: string } | null
      return Boolean(body?.query?.includes('query GetStores'))
    })
    const liveIndexResponse = page.waitForResponse((res) => {
      if (!res.url().includes('/api/graphql')) return false
      const body = res.request().postDataJSON() as { query?: string } | null
      return Boolean(body?.query?.includes('query GetStoreOpeningIndex'))
    })

    // Remove `?at` client-side so GetStores, GetStoreFilterFacets, GetStoreMapPins, and
    // GetStoreOpeningIndex all use the controlled independent server clock without SSR drift.
    if (targetPath === '/en-NL') {
      await page.getByRole('link', { name: /JUMBO Store Locator/i }).click()
    } else {
      await page.evaluate((dest) => {
        const nuxtApp = (window as unknown as { useNuxtApp?: () => { $router: { push: (p: string) => Promise<void> } } })
        if (typeof nuxtApp.useNuxtApp === 'function') {
          void nuxtApp.useNuxtApp().$router.push(dest)
          return
        }
        window.history.pushState({}, '', dest)
        window.dispatchEvent(new PopStateEvent('popstate'))
      }, targetPath)
    }

    await page.waitForURL((url) => !url.searchParams.has('at'))
    await Promise.all([liveStoresResponse, liveIndexResponse])
    await page.waitForLoadState('networkidle')
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()
    e2eState.liveGetStoresCalls = 0
    e2eState.liveGetMapPinsCalls = 0
    e2eState.trackGetStores = true
  },
)

When(
  'I activate the {string} filter and reset live request counters',
  async ({ page, e2eState }, filterLabel: string) => {
    e2eState.trackGetStores = false
    const getStoresResponse = page.waitForResponse((res) => {
      if (!res.url().includes('/api/graphql')) return false
      const body = res.request().postDataJSON() as {
        query?: string
        variables?: { filter?: { openNow?: boolean } }
      } | null
      return Boolean(
        body?.query?.includes('query GetStores') && body.variables?.filter?.openNow === true,
      )
    })
    const getMapPinsResponse = page.waitForResponse((res) => {
      if (!res.url().includes('/api/graphql')) return false
      const body = res.request().postDataJSON() as {
        query?: string
        variables?: { filter?: { openNow?: boolean } }
      } | null
      return Boolean(
        body?.query?.includes('query GetStoreMapPins') && body.variables?.filter?.openNow === true,
      )
    })
    await page.getByRole('button', { name: new RegExp(filterLabel, 'i') }).click()
    await page.waitForURL(/openNow=true/)
    await Promise.all([getStoresResponse, getMapPinsResponse])
    await page.waitForLoadState('networkidle')
    e2eState.liveGetStoresCalls = 0
    e2eState.liveGetMapPinsCalls = 0
    e2eState.trackGetStores = true
  },
)

When(
  'I advance both browser and server clocks by {int} milliseconds',
  async ({ page, e2eState }, durationMs: number) => {
    if (e2eState.serverClockMs !== null) {
      e2eState.serverClockMs += durationMs
    }
    await page.clock.runFor(durationMs)
  },
)

When(
  'I advance only the browser clock by {int} milliseconds',
  async ({ page }, durationMs: number) => {
    await page.clock.runFor(durationMs)
  },
)

Then(
  'at most {int} live GetStores GraphQL requests should have been sent',
  async ({ e2eState }, maxCalls: number) => {
    expect(e2eState.liveGetStoresCalls).toBeGreaterThanOrEqual(1)
    expect(e2eState.liveGetStoresCalls).toBeLessThanOrEqual(maxCalls)
  },
)

Then(
  'zero live GetStoreMapPins GraphQL requests should have been sent',
  async ({ e2eState }) => {
    expect(e2eState.liveGetMapPinsCalls).toBe(0)
  },
)
