import { createOpeningStatusEvaluator } from './openingHours.js'
import { normalizeSearchText } from './parser.js'
import type {
  PaginatedStoresResult,
  ParsedStore,
  StoreFilterCriteria,
} from './types.js'

const DEFAULT_PAGE = 1
const DEFAULT_PAGE_SIZE = 12
const MAX_PAGE_SIZE = 100
const MAX_SEARCH_TOKENS = 12

export interface PreparedSearchQuery {
  normalized: string
  compact: string
  tokens: readonly string[]
}

/**
 * Normalizes and tokenizes a raw search query once so it can be reused across
 * all stores without repeating Unicode NFD normalization and regex work.
 * Caps tokens to prevent worst-case CPU amplification on abusive multi-word inputs.
 */
export function prepareSearchQuery(rawQuery: string): PreparedSearchQuery {
  const normalized = normalizeSearchText(rawQuery)
  if (!normalized) {
    return { normalized: '', compact: '', tokens: [] }
  }
  return {
    normalized,
    compact: normalized.replace(/\s+/g, ''),
    tokens: normalized.split(' ').filter(Boolean).slice(0, MAX_SEARCH_TOKENS),
  }
}

/**
 * Checks whether a store matches a normalized multi-token search query.
 * Returns a relevance score (> 0 when matching, 0 when not matching).
 */
export function scoreStoreSearchMatch(
  store: ParsedStore,
  query: string | PreparedSearchQuery,
): number {
  const prepared = typeof query === 'string' ? prepareSearchQuery(query) : query
  const { normalized: normalizedQuery, compact: compactQuery, tokens } = prepared
  if (!normalizedQuery) return 1

  // Every search token must appear somewhere in the store's combined search fields
  // (or as a compact postal-code match when user omits/includes the Dutch space)
  const matchesAllTokens = tokens.every(
    (token) =>
      store.searchIndex.combined.includes(token) ||
      store.searchIndex.postalCode.includes(token),
  )

  const matchesCompactPostal =
    compactQuery.length >= 4 && store.searchIndex.postalCode.includes(compactQuery)

  if (!matchesAllTokens && !matchesCompactPostal) {
    return 0
  }

  let score = 10

  // Exact or prefix city / name / postal matches rank highest
  if (store.searchIndex.storeId === normalizedQuery) score += 200
  if (store.searchIndex.postalCode === compactQuery) score += 160
  if (store.searchIndex.name === normalizedQuery) score += 150
  if (store.searchIndex.city === normalizedQuery) score += 120
  if (store.searchIndex.city.startsWith(normalizedQuery)) score += 70
  if (store.searchIndex.name.startsWith(normalizedQuery)) score += 60
  if (store.searchIndex.name.includes(normalizedQuery)) score += 40
  if (store.searchIndex.street.startsWith(normalizedQuery)) score += 35
  if (store.searchIndex.postalCode.startsWith(compactQuery)) score += 50

  return score
}

/**
 * Filters a list of parsed stores by search query, city, opening status,
 * location types, facilities, and commerce capabilities.
 */
export function filterStores(
  stores: readonly ParsedStore[],
  criteria: StoreFilterCriteria | null | undefined,
  now: Date = new Date(),
): ParsedStore[] {
  if (!criteria) {
    return [...stores]
  }

  const preparedQuery = criteria.query ? prepareSearchQuery(criteria.query) : null
  const hasQuery = Boolean(preparedQuery?.normalized)
  const normalizedCity = criteria.city ? normalizeSearchText(criteria.city) : ''
  const allowedLocationTypes =
    criteria.locationTypes && criteria.locationTypes.length > 0
      ? new Set(criteria.locationTypes)
      : null
  const openEvaluator = criteria.openNow
    ? createOpeningStatusEvaluator(now.getTime())
    : null

  const scored: Array<{ store: ParsedStore; score: number }> = []

  for (const store of stores) {
    if (normalizedCity && store.searchIndex.city !== normalizedCity) {
      continue
    }

    if (allowedLocationTypes && !allowedLocationTypes.has(store.facilities.locationType)) {
      continue
    }

    if (criteria.freeParking && store.facilities.parking !== 'FREE') {
      continue
    }

    if (criteria.homeDelivery && !store.commerce.homeDelivery.available) {
      continue
    }

    if (criteria.collection && !store.commerce.collection.available) {
      continue
    }

    if (criteria.selfScan && !store.facilities.selfScan) {
      continue
    }

    if (criteria.wifi && !store.facilities.wifi) {
      continue
    }

    if (criteria.flowers && !store.facilities.flowers) {
      continue
    }

    if (criteria.liquorService && !store.facilities.liquorService) {
      continue
    }

    let score = 1
    if (hasQuery && preparedQuery) {
      score = scoreStoreSearchMatch(store, preparedQuery)
      if (score <= 0) {
        continue
      }
    }

    if (openEvaluator && !openEvaluator.isOpen(store.openingHours)) {
      continue
    }

    scored.push({ store, score })
  }

  if (hasQuery) {
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return a.store.name.localeCompare(b.store.name, 'nl')
    })
  }

  return scored.map((entry) => entry.store)
}

/**
 * Slices filtered stores into a clamped, strongly-typed paginated response.
 */
export function paginateStores(
  stores: readonly ParsedStore[],
  requestedPage?: number | null,
  requestedPageSize?: number | null,
): PaginatedStoresResult {
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(requestedPageSize ?? DEFAULT_PAGE_SIZE)),
  )
  const totalCount = stores.length
  const totalPages = totalCount === 0 ? 1 : Math.ceil(totalCount / pageSize)
  const page = Math.min(
    totalPages,
    Math.max(1, Math.floor(requestedPage ?? DEFAULT_PAGE)),
  )

  const startIndex = (page - 1) * pageSize
  const items = stores.slice(startIndex, startIndex + pageSize)

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  }
}
