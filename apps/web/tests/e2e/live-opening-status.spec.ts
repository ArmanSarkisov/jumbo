import { expect, test } from '@playwright/test'

test.describe('Live Store Opening Status — Acceptance Scenarios', () => {
  test('flips card, map popup, and open detail dialog synchronously at 21:00 without waiting for GraphQL', async ({
    page,
  }) => {
    // Install virtual clock at Monday 2026-01-12 20:58:43 CET (19:58:43 UTC)
    await page.clock.install({ time: new Date('2026-01-12T19:58:43.000Z') })

    let liveGetStoresCalls = 0
    let trackGetStores = false

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as {
        query?: string
        variables?: Record<string, unknown>
      }
      const query = postData?.query ?? ''

      // Align serverTime with the browser virtual clock so skew offset is 0
      if (query.includes('serverTime') && !query.includes('storeOpeningIndex')) {
        const currentIso = await page.evaluate(() => new Date().toISOString())
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { serverTime: currentIso } }),
        })
        return
      }

      if (query.includes('query GetStores')) {
        if (trackGetStores) liveGetStoresCalls += 1
        // Evaluate backend snapshot at virtual clock time
        const currentIso = await page.evaluate(() => new Date().toISOString())
        const modifiedBody = {
          ...postData,
          variables: { ...(postData.variables ?? {}), at: currentIso },
        }
        await route.continue({ postData: JSON.stringify(modifiedBody) })
        return
      }

      await route.continue()
    })

    // Initial load via SSR uses ?at for initial snapshot, then remove ?at? Better: load /en-NL?q=3126
    // Wait: SSR talks directly to subgraph (real wall clock), then client clock ticks immediately on mount
    // to 20:58:43 CET (virtual clock) and evaluates locally with @jumbo/opening-hours!
    await page.goto('/en-NL?q=3126', { waitUntil: 'networkidle' })
    trackGetStores = true

    const card = page.locator('article[data-store-id="3126"]')
    await expect(card).toBeVisible()
    await expect(card.getByText('Open now')).toBeVisible()
    await expect(card.getByText('Open until 21:00')).toBeVisible()

    // Open map pin popup and verify it shows Open now
    await page.locator('.jumbo-map-pin').first().click()
    const popup = page.locator('.leaflet-popup-content')
    await expect(popup.getByText('Open now')).toBeVisible()

    // Open Detail Dialog and verify it shows Open now
    await card.getByRole('button', { name: /Details/i }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Open now')).toBeVisible()

    // Advance to 20:59:59.900 CET (19:59:59.900 UTC) -> still OPEN everywhere
    await page.clock.pauseAt(new Date('2026-01-12T19:59:59.900Z'))
    await expect(dialog.getByText('Open now')).toBeVisible()
    await expect(card.getByText('Open now')).toBeVisible()
    await expect(popup.getByText('Open now')).toBeVisible()

    // Advance 100ms to exact 21:00:00.000 CET -> card, popup, and open dialog all flip immediately
    await page.clock.runFor(100)
    await expect(dialog.getByText('Closed')).toBeVisible()
    await expect(dialog.getByText('Opens Tomorrow at 08:00')).toBeVisible()
    await expect(card.getByText('Closed')).toBeVisible()
    await expect(card.getByText('Opens Tomorrow at 08:00')).toBeVisible()
    await expect(popup.getByText('Closed')).toBeVisible()
    await expect(popup.getByText('Opens Tomorrow at 08:00')).toBeVisible()

    // With openNow OFF, zero time-driven GetStores GraphQL calls were fired
    expect(liveGetStoresCalls).toBe(0)
  })

  test('hides closing store immediately under openNow filter while keeping its open dialog visible and updating to Closed', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-01-12T19:58:43.000Z') })

    let releaseDelayedRefresh: (() => void) | null = null
    let refreshCount = 0

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as {
        query?: string
        variables?: Record<string, unknown>
      }
      const query = postData?.query ?? ''

      if (query.includes('serverTime') && !query.includes('storeOpeningIndex')) {
        const currentIso = await page.evaluate(() => new Date().toISOString())
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { serverTime: currentIso } }),
        })
        return
      }

      if (query.includes('query GetStores')) {
        refreshCount += 1
        const currentIso = await page.evaluate(() => new Date().toISOString())
        // Hold the post-21:00 refresh in flight to prove the UI updates BEFORE GraphQL returns
        if (currentIso >= '2026-01-12T20:00:00.000Z') {
          await new Promise<void>((resolve) => {
            releaseDelayedRefresh = resolve
          })
        }
        const modifiedBody = {
          ...postData,
          variables: { ...(postData.variables ?? {}), at: currentIso },
        }
        await route.continue({ postData: JSON.stringify(modifiedBody) })
        return
      }

      await route.continue()
    })

    await page.goto('/en-NL?q=3126', { waitUntil: 'networkidle' })
    // Enable Open now filter client-side (so query uses our mocked 20:58:43 CET clock)
    await page.getByRole('button', { name: /Open now/i }).click()
    const card = page.locator('article[data-store-id="3126"]')
    await expect(card).toBeVisible()

    // Open Detail Dialog
    await card.getByRole('button', { name: /Details/i }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Open now')).toBeVisible()

    // Advance across 21:00:00 while GraphQL refresh is intentionally delayed
    await page.clock.runFor(77_000)

    // Store disappears from the openNow filtered list immediately AND open dialog survives & shows Closed
    await expect(card).toHaveCount(0)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Closed')).toBeVisible()
    await expect(dialog.getByText('Opens Tomorrow at 08:00')).toBeVisible()

    // Release delayed GraphQL refresh and confirm closed store is not restored
    expect(refreshCount).toBeGreaterThanOrEqual(2)
    releaseDelayedRefresh?.()
    await expect(card).toHaveCount(0)
    await expect(dialog).toBeVisible()
  })

  test('makes zero time-driven search requests across 10 visible minutes with no boundary changes', async ({
    page,
  }) => {
    // Monday 2026-01-12 14:05:10 CET (13:05:10 UTC) — midday, no stores open/close between 14:05 and 14:15
    await page.clock.install({ time: new Date('2026-01-12T13:05:10.000Z') })

    let timeDrivenGetStoresCalls = 0
    let armed = false

    await page.route('**/api/graphql', async (route) => {
      const postData = route.request().postDataJSON() as { query?: string }
      const query = postData?.query ?? ''

      if (query.includes('serverTime') && !query.includes('storeOpeningIndex')) {
        const currentIso = await page.evaluate(() => new Date().toISOString())
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { serverTime: currentIso } }),
        })
        return
      }

      if (armed && query.includes('query GetStores')) {
        timeDrivenGetStoresCalls += 1
      }
      await route.continue()
    })

    await page.goto('/en-NL', { waitUntil: 'networkidle' })
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()
    armed = true

    // Advance 10 full visible minutes (14:05:10 -> 14:15:10 CET)
    await page.clock.runFor(10 * 60_000)

    expect(timeDrivenGetStoresCalls).toBe(0)
  })
})
