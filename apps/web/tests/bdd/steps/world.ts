import {
  After,
  AfterAll,
  Before,
  BeforeAll,
  setDefaultTimeout,
  setWorldConstructor,
  World,
} from '@cucumber/cucumber'
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test'

setDefaultTimeout(20_000)

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000'

let sharedBrowser: Browser | null = null

export class StoreLocatorWorld extends World {
  baseUrl = BASE_URL
  context!: BrowserContext
  page!: Page
}

setWorldConstructor(StoreLocatorWorld)

BeforeAll(async () => {
  sharedBrowser = await chromium.launch()
})

Before(async function (this: StoreLocatorWorld) {
  if (!sharedBrowser) {
    throw new Error('Chromium browser was not initialized')
  }
  this.context = await sharedBrowser.newContext({ viewport: { width: 1280, height: 800 } })
  this.page = await this.context.newPage()
})

After(async function (this: StoreLocatorWorld) {
  await this.context?.close()
})

AfterAll(async () => {
  await sharedBrowser?.close()
  sharedBrowser = null
})
