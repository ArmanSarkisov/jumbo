import type { Page } from '@playwright/test'
import { createBdd, test as base } from 'playwright-bdd'

export interface E2eScenarioState {
  mapPinsRequested: boolean
  scrollBeforeZoom: number
  lastBffStatus: number | null
  simulateGraphqlError: boolean
  liveGetStoresCalls: number
  liveGetMapPinsCalls: number
  trackGetStores: boolean
  refreshCount: number
  releaseDelayedRefresh: (() => void) | null
  releaseDelayedMapPins: (() => void) | null
  serverClockMs: number | null
}

export const test = base.extend<{ e2eState: E2eScenarioState }>({
  // eslint-disable-next-line no-empty-pattern
  e2eState: async ({}, use) => {
    await use({
      mapPinsRequested: false,
      scrollBeforeZoom: 0,
      lastBffStatus: null,
      simulateGraphqlError: false,
      liveGetStoresCalls: 0,
      liveGetMapPinsCalls: 0,
      trackGetStores: false,
      refreshCount: 0,
      releaseDelayedRefresh: null,
      releaseDelayedMapPins: null,
      serverClockMs: null,
    })
  },
})

export const { Given, When, Then } = createBdd(test)

export async function gotoHydrated(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'networkidle' })
}
