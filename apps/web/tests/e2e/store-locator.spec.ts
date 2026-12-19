import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function gotoHydrated(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'networkidle' })
}

test.describe('Jumbo Store Locator — E2E & Accessibility', () => {
  test('renders paginated overview of all 806 stores with required fields and navigates pages', async ({
    page,
  }) => {
    // Root "/" redirects to default locale prefix "/en-NL"
    await gotoHydrated(page, '/')
    await expect(page).toHaveURL(/\/en-NL$/)

    // Monday 2026-01-12 12:00 CET (11:00 UTC) -> stores open
    await gotoHydrated(page, '/en-NL?at=2026-01-12T11:00:00Z')

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Find a Jumbo store near you',
    )
    await expect(page.getByText('Showing 1–12 of 806 stores')).toBeVisible()

    const cards = page.locator('article[data-store-id]')
    await expect(cards).toHaveCount(12)

    const firstCard = cards.first()
    await expect(firstCard.getByRole('heading', { level: 2 })).toBeVisible()
    await expect(firstCard.locator('address')).toBeVisible()
    await expect(firstCard.getByRole('link', { name: /Visit website/i })).toHaveAttribute(
      'href',
      /^https:\/\/www\.jumbo\.com\//,
    )
    await expect(firstCard.getByText('Open now')).toBeVisible()

    // Navigate to page 2 while preserving /en-NL prefix
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page).toHaveURL(/\/en-NL\?.*page=2/)
    await expect(page.getByText('Showing 13–24 of 806 stores')).toBeVisible()
  })

  test('displays next opening time when closed and switches URL-prefixed locales (en-NL ↔ nl-NL)', async ({
    page,
  }) => {
    // Monday 2026-01-12 22:30 CET (21:30 UTC) -> stores closed, opening tomorrow
    await gotoHydrated(page, '/en-NL?q=3126&at=2026-01-12T21:30:00Z')

    const storeCard = page.locator('article[data-store-id="3126"]')
    await expect(storeCard).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-NL')
    await expect(storeCard.getByText('Closed')).toBeVisible()
    await expect(storeCard.getByText('Opens Tomorrow at 08:00')).toBeVisible()

    // Switch locale to Dutch (nl-NL) via header link -> URL updates to /nl-NL while preserving query
    await page.getByRole('link', { name: 'NL', exact: true }).click()
    await expect(page).toHaveURL(/\/nl-NL\?.*q=3126/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl-NL')
    await expect(storeCard.getByText('Gesloten')).toBeVisible()
    await expect(storeCard.getByText('Opent Morgen om 08:00')).toBeVisible()
  })

  test('supports search autocomplete with keyboard selection and filter reset', async ({
    page,
  }) => {
    await gotoHydrated(page, '/en-NL?at=2026-01-12T11:00:00Z')

    const searchInput = page.getByRole('combobox', { name: /Search stores/i })
    await searchInput.fill('Eindh')

    // Wait for autocomplete suggestions listbox (Reka UI highlights first match "Eindhoven")
    const eindhovenOption = page.getByRole('option', { name: /Eindhoven/i }).first()
    await expect(eindhovenOption).toBeVisible()

    // Verify keyboard navigation: move down to second suggestion, back up to Eindhoven, then select
    await searchInput.press('ArrowDown')
    await searchInput.press('ArrowUp')
    await searchInput.press('Enter')

    await expect(page).toHaveURL(/\/en-NL\?.*city=Eindhoven/)
    await expect(page.getByText('Showing 1–12 of 14 stores')).toBeVisible()

    // Reset filters returns all 806 stores
    await page.getByRole('button', { name: /Reset filters/i }).click()
    await expect(page.getByText('Showing 1–12 of 806 stores')).toBeVisible()
  })

  test('opens accessible native store detail dialog with weekly hours, facilities, and commerce', async ({
    page,
  }) => {
    await gotoHydrated(page, '/en-NL?q=3126&at=2026-01-12T11:00:00Z')

    await page
      .getByRole('button', { name: /Details Jumbo Eindhoven Nederlandplein/i })
      .click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { level: 1 })).toContainText(
      'Jumbo Eindhoven Nederlandplein',
    )
    await expect(dialog.getByRole('table')).toBeVisible()
    await expect(dialog.getByText('Free parking')).toBeVisible()
    await expect(dialog.getByText('Home delivery')).toBeVisible()

    // Close via Escape and verify the card does not keep a stuck yellow selection ring
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.locator('article[data-store-id="3126"]')).not.toHaveClass(/ring-\[#FDC513\]/)
  })

  test('renders interactive Leaflet map view and zooms without scrolling the page', async ({
    page,
  }) => {
    await gotoHydrated(page, '/en-NL?city=Eindhoven&at=2026-01-12T11:00:00Z')

    const mapRegion = page.getByRole('region', { name: /Interactive map/i })
    await expect(mapRegion).toBeVisible()
    await expect(mapRegion.getByText('14 stores on map')).toBeVisible()
    await expect(page.locator('.leaflet-container')).toBeVisible()

    // Scroll just enough that zoom buttons are visible while the map extends below the fold;
    // clicking zoom controls must never cause the page to scroll further.
    await page.evaluate(() => window.scrollTo(0, 120))
    const scrollBefore = await page.evaluate(() => window.scrollY)
    await mapRegion.getByRole('button', { name: 'Zoom in' }).click()
    await mapRegion.getByRole('button', { name: 'Zoom out' }).click()
    const scrollAfter = await page.evaluate(() => window.scrollY)
    expect(scrollAfter).toBe(scrollBefore)

    // Clicking a store pin directly on the map highlights its card in the list,
    // and closing the popup clears the highlight.
    await gotoHydrated(page, '/en-NL?q=3126&at=2026-01-12T11:00:00Z')
    await expect(page.locator('.jumbo-map-pin')).toHaveCount(1)
    await page.locator('.jumbo-map-pin').first().click()
    await expect(page.locator('article[data-store-id="3126"]')).toHaveClass(/ring-\[#FDC513\]/)
    await page.locator('.leaflet-popup-close-button').click()
    await expect(page.locator('article[data-store-id="3126"]')).not.toHaveClass(/ring-\[#FDC513\]/)
  })

  test('displays error state and recovers cleanly on retry when GraphQL fails', async ({
    page,
  }) => {
    await gotoHydrated(page, '/en-NL?at=2026-01-12T11:00:00Z')
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()

    let shouldFail = true
    await page.route('**/api/graphql', async (route) => {
      if (shouldFail) {
        await route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ statusMessage: 'Simulated upstream error' }),
        })
        return
      }
      await route.continue()
    })

    // Trigger client-side query that hits mocked 502
    await page.getByRole('button', { name: 'Free parking' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByText("We couldn't load the stores right now")).toBeVisible()

    // Recover on Retry
    shouldFail = false
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('alert')).toBeHidden()
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()
  })

  test('persists page size and view mode via SSR cookies without polluting URL or causing layout shift', async ({
    page,
  }) => {
    await gotoHydrated(page, '/en-NL?at=2026-01-12T11:00:00Z')

    // Change per-page to 24 and switch to List view
    await page.getByLabel('Per page').selectOption('24')
    await expect(page.locator('article[data-store-id]')).toHaveCount(24)

    await page.getByRole('button', { name: 'List', exact: true }).click()
    await expect(page.getByRole('button', { name: 'List', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    // URL must not contain pageSize or view query params
    expect(page.url()).not.toContain('pageSize=')
    expect(page.url()).not.toContain('view=')

    // Reload and verify SSR already delivers 24 cards in List view on initial HTML (zero hydration flash)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('article[data-store-id]')).toHaveCount(24)
    await expect(page.getByRole('button', { name: 'List', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('region', { name: /Interactive map/i })).toHaveCount(0)
  })

  test('passes automated WCAG 2.1 AA accessibility checks on main view and detail modal', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await gotoHydrated(page, '/en-NL?at=2026-01-12T11:00:00Z')
    await page.getByRole('button', { name: 'List', exact: true }).click()
    await expect(page.locator('article[data-store-id]').first()).toBeVisible()

    const mainAudit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    expect(mainAudit.violations).toEqual([])

    // Also audit open store detail dialog
    await page.locator('article[data-store-id]').first().getByRole('button', { name: /Details/i }).click()
    await expect(page.locator('dialog[open]')).toBeVisible()

    const dialogAudit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    expect(dialogAudit.violations).toEqual([])
  })
})
