import { Given, Then, When } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import type { StoreLocatorWorld } from './world.ts'

Given(
  'I open the store locator at {string}',
  async function (this: StoreLocatorWorld, isoTime: string) {
    await this.page.goto(`${this.baseUrl}/en-NL?at=${encodeURIComponent(isoTime)}`, {
      waitUntil: 'networkidle',
    })
  },
)

Given(
  'I open the store locator for query {string} at {string}',
  async function (this: StoreLocatorWorld, query: string, isoTime: string) {
    const params = new URLSearchParams({ q: query, at: isoTime })
    await this.page.goto(`${this.baseUrl}/en-NL?${params.toString()}`, {
      waitUntil: 'networkidle',
    })
  },
)

When(
  'I click the {string} pagination button',
  async function (this: StoreLocatorWorld, label: string) {
    await this.page.getByRole('button', { name: label }).click()
  },
)

When(
  'I search for {string} and choose the city suggestion {string}',
  async function (this: StoreLocatorWorld, query: string, city: string) {
    const searchInput = this.page.getByRole('combobox', { name: /Search stores/i })
    await searchInput.fill(query)
    const option = this.page.getByRole('option', { name: new RegExp(city, 'i') }).first()
    await expect(option).toBeVisible()
    await option.click()
  },
)

When('I reset all active filters', async function (this: StoreLocatorWorld) {
  await this.page
    .getByRole('group', { name: 'Store filters' })
    .getByRole('button', { name: /Reset filters/i })
    .click()
})

When(
  'I open details for store {string}',
  async function (this: StoreLocatorWorld, storeId: string) {
    const card = this.page.locator(`article[data-store-id="${storeId}"]`)
    await card.getByRole('button', { name: /Details/i }).click()
  },
)

When(
  'I switch the language to {string}',
  async function (this: StoreLocatorWorld, localeCode: string) {
    await this.page.getByRole('link', { name: localeCode, exact: true }).click()
  },
)

Then(
  'I should see {string}',
  async function (this: StoreLocatorWorld, text: string) {
    await expect(this.page.getByText(text)).toBeVisible()
  },
)

Then(
  'I should see {int} store cards with name, address, website link, and {string} status',
  async function (this: StoreLocatorWorld, count: number, statusText: string) {
    const cards = this.page.locator('article[data-store-id]')
    await expect(cards).toHaveCount(count)

    const firstCard = cards.first()
    await expect(firstCard.getByRole('heading', { level: 2 })).toBeVisible()
    await expect(firstCard.locator('address')).toBeVisible()
    await expect(firstCard.getByRole('link', { name: /Visit website/i })).toHaveAttribute(
      'href',
      /^https:\/\/www\.jumbo\.com\//,
    )
    await expect(firstCard.getByText(statusText)).toBeVisible()
  },
)

Then(
  'store {string} should show status {string} and {string}',
  async function (
    this: StoreLocatorWorld,
    storeId: string,
    statusText: string,
    nextOpeningText: string,
  ) {
    const card = this.page.locator(`article[data-store-id="${storeId}"]`)
    await expect(card).toBeVisible()
    await expect(card.getByText(statusText)).toBeVisible()
    await expect(card.getByText(nextOpeningText)).toBeVisible()
  },
)

Then(
  'the detail dialog should display {string} with an opening hours table',
  async function (this: StoreLocatorWorld, storeName: string) {
    const dialog = this.page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { level: 2 })).toContainText(storeName)
    await expect(dialog.getByRole('table')).toBeVisible()
  },
)

Then(
  'the detail dialog should list facilities {string} and {string}',
  async function (this: StoreLocatorWorld, firstFacility: string, secondFacility: string) {
    const dialog = this.page.locator('dialog[open]')
    await expect(dialog.getByText(firstFacility)).toBeVisible()
    await expect(dialog.getByText(secondFacility)).toBeVisible()
  },
)

Then(
  'the page language should be {string}',
  async function (this: StoreLocatorWorld, lang: string) {
    await expect(this.page.locator('html')).toHaveAttribute('lang', lang)
  },
)
