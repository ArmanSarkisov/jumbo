import { computeOpenStoreIds } from '@jumbo/opening-hours'
import { describe, expect, it } from 'vitest'
import { getAutocompleteSuggestions } from '../src/domain/autocomplete.js'
import {
  filterStores,
  paginateStores,
  prepareSearchQuery,
  scoreStoreSearchMatch,
} from '../src/domain/filter.js'
import { loadDefaultStoreRepository } from '../src/domain/repository.js'

const repo = loadDefaultStoreRepository()
const allStores = repo.getAll()

describe('store filtering, pagination & autocomplete', () => {
  it('filters by multi-token text, city, street, and postal code with or without spaces', () => {
    const byCompactPostal = filterStores(allStores, { query: '5628AJ' })
    expect(byCompactPostal.some((s) => s.storeId === '3126')).toBe(true)

    const bySpacedPostal = filterStores(allStores, { query: '5628 AJ' })
    expect(bySpacedPostal.some((s) => s.storeId === '3126')).toBe(true)

    const byMultiToken = filterStores(allStores, { query: 'eindhoven nederlandplein' })
    expect(byMultiToken[0]?.storeId).toBe('3126')

    const byExactCity = filterStores(allStores, { city: 'Amsterdam' })
    expect(byExactCity).toHaveLength(25)
    expect(byExactCity.every((s) => s.address.displayCity === 'Amsterdam')).toBe(true)
  })

  it('combines openNow, locationTypes, facilities, and commerce filters', () => {
    // Monday 2026-01-12 12:00 CET -> 11:00 UTC (midday)
    const midday = new Date('2026-01-12T11:00:00Z')
    // Monday 2026-01-12 03:00 CET -> 02:00 UTC (middle of the night)
    const midnight = new Date('2026-01-12T02:00:00Z')

    const openAtMidday = filterStores(allStores, { openNow: true }, midday)
    const openAtNight = filterStores(allStores, { openNow: true }, midnight)

    expect(openAtMidday.length).toBeGreaterThan(700)
    expect(openAtNight.length).toBe(0)
    expect(new Set(openAtMidday.map((s) => s.storeId))).toEqual(
      computeOpenStoreIds(allStores, midday.getTime()),
    )

    const combined = filterStores(
      allStores,
      {
        city: 'Eindhoven',
        freeParking: true,
        homeDelivery: true,
        locationTypes: ['SUPERMARKET'],
      },
      midday,
    )
    expect(combined.length).toBeGreaterThan(0)
    expect(
      combined.every(
        (s) =>
          s.address.displayCity === 'Eindhoven' &&
          s.facilities.parking === 'FREE' &&
          s.commerce.homeDelivery.available &&
          s.facilities.locationType === 'SUPERMARKET',
      ),
    ).toBe(true)

    // Cover all remaining boolean filters and multi-value locationTypes OR semantics
    const multiFacilities = filterStores(allStores, {
      collection: true,
      selfScan: true,
      wifi: true,
      flowers: true,
      liquorService: true,
    })
    expect(
      multiFacilities.every(
        (s) =>
          s.commerce.collection.available &&
          s.facilities.selfScan &&
          s.facilities.wifi &&
          s.facilities.flowers &&
          s.facilities.liquorService,
      ),
    ).toBe(true)

    const multiTypes = filterStores(allStores, {
      locationTypes: ['SUPERMARKET', 'PICK_UP_POINT'],
    })
    expect(multiTypes.length).toBeGreaterThan(0)
    expect(
      multiTypes.every(
        (s) =>
          s.facilities.locationType === 'SUPERMARKET' ||
          s.facilities.locationType === 'PICK_UP_POINT',
      ),
    ).toBe(true)
  })

  it('paginates accurately and clamps out-of-range page numbers', () => {
    const first = paginateStores(allStores, 1, 12)
    expect(first.totalCount).toBe(806)
    expect(first.totalPages).toBe(68)
    expect(first.items).toHaveLength(12)
    expect(first.hasPreviousPage).toBe(false)
    expect(first.hasNextPage).toBe(true)

    const clampedHigh = paginateStores(allStores, 999, 12)
    expect(clampedHigh.page).toBe(68)
    expect(clampedHigh.items).toHaveLength(2)
    expect(clampedHigh.hasNextPage).toBe(false)
    expect(clampedHigh.hasPreviousPage).toBe(true)

    const clampedLow = paginateStores(allStores, -5, 12)
    expect(clampedLow.page).toBe(1)

    const empty = paginateStores([], 1, 12)
    expect(empty.totalCount).toBe(0)
    expect(empty.totalPages).toBe(1)
    expect(empty.items).toHaveLength(0)
  })

  it('returns ranked city and store autocomplete suggestions', () => {
    const suggestions = getAutocompleteSuggestions(allStores, 'eindh', 8)
    expect(suggestions.length).toBeGreaterThan(0)
    expect(suggestions.length).toBeLessThanOrEqual(8)

    const first = suggestions[0]
    expect(first?.kind).toBe('CITY')
    expect(first?.label).toBe('Eindhoven')
    expect(first?.matchCount).toBe(14)

    expect(suggestions.some((s) => s.kind === 'STORE' && s.city === 'Eindhoven')).toBe(true)

    const streetSuggestions = getAutocompleteSuggestions(allStores, 'nederlandplein', 5)
    expect(streetSuggestions.some((s) => s.kind === 'STORE' && s.storeId === '3126')).toBe(true)
    expect(getAutocompleteSuggestions(allStores, '   ', 8)).toEqual([])

    // limit=1 when city matches returns only the top city suggestion
    const singleSuggestion = getAutocompleteSuggestions(allStores, 'eindhoven', 1)
    expect(singleSuggestion).toHaveLength(1)
    expect(singleSuggestion[0]?.kind).toBe('CITY')
    expect(singleSuggestion[0]?.id).toBe('city:eindhoven')

    // prepareSearchQuery matches string overload identically and caps token count
    const sampleStore = repo.getById('3126')!
    const prepared = prepareSearchQuery('  Eindhoven 5628 AJ ')
    expect(scoreStoreSearchMatch(sampleStore, prepared)).toBe(
      scoreStoreSearchMatch(sampleStore, '  Eindhoven 5628 AJ '),
    )
    const cappedTokens = prepareSearchQuery(
      Array.from({ length: 30 }, (_, i) => `tok${i}`).join(' '),
    )
    expect(cappedTokens.tokens).toHaveLength(12)
  })
})
