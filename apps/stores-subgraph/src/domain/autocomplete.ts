import { prepareSearchQuery, scoreStoreSearchMatch } from './filter.js'
import type { ParsedStore, SearchSuggestionItem } from './types.js'

const DEFAULT_LIMIT = 8
const MAX_LIMIT = 20

/**
 * Generates ranked autocomplete suggestions combining matching cities (with store counts)
 * and matching stores (by name, street, postal code, or store ID).
 */
export function getAutocompleteSuggestions(
  stores: readonly ParsedStore[],
  rawQuery: string,
  requestedLimit?: number | null,
): SearchSuggestionItem[] {
  const preparedQuery = prepareSearchQuery(rawQuery)
  const normalizedQuery = preparedQuery.normalized
  if (!normalizedQuery) {
    return []
  }

  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(requestedLimit ?? DEFAULT_LIMIT)))

  // 1. Collect matching cities with counts
  const cityCounts = new Map<
    string,
    { normCity: string; displayCity: string; count: number; rank: number }
  >()
  for (const store of stores) {
    const normCity = store.searchIndex.city
    if (!normCity.includes(normalizedQuery)) {
      continue
    }

    const existing = cityCounts.get(normCity)
    if (existing) {
      existing.count += 1
    } else {
      const rank = normCity === normalizedQuery ? 3 : normCity.startsWith(normalizedQuery) ? 2 : 1
      cityCounts.set(normCity, {
        normCity,
        displayCity: store.address.displayCity,
        count: 1,
        rank,
      })
    }
  }

  const sortedCities = [...cityCounts.values()]
    .sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank
      if (b.count !== a.count) return b.count - a.count
      return a.displayCity.localeCompare(b.displayCity, 'nl')
    })
    .slice(0, Math.min(3, Math.ceil(limit / 2)))

  const citySuggestions: SearchSuggestionItem[] = sortedCities.map((entry) => ({
    id: `city:${entry.normCity}`,
    kind: 'CITY',
    label: entry.displayCity,
    secondaryLabel: null,
    storeId: null,
    city: entry.displayCity,
    matchCount: entry.count,
  }))

  // 2. Collect top matching stores only when slots remain
  const remainingSlots = limit - citySuggestions.length
  if (remainingSlots <= 0) {
    return citySuggestions
  }

  const matchingStores = stores
    .map((store) => ({ store, score: scoreStoreSearchMatch(store, preparedQuery) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return a.store.name.localeCompare(b.store.name, 'nl')
    })
    .slice(0, remainingSlots)

  const storeSuggestions: SearchSuggestionItem[] = matchingStores.map(({ store }) => ({
    id: `store:${store.storeId}`,
    kind: 'STORE',
    label: store.name,
    secondaryLabel: `${store.address.formattedStreet}, ${store.address.formattedPostalCode} ${store.address.displayCity}`,
    storeId: store.storeId,
    city: store.address.displayCity,
    matchCount: null,
  }))

  return [...citySuggestions, ...storeSuggestions]
}
