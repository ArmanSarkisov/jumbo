import { computeOpenStoreIds } from '@jumbo/opening-hours'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseStoreDataset } from './parser.js'
import { DAY_KEYS, LOCATION_TYPES, type LocationType, type ParsedStore } from './types.js'

export interface StoreRepository {
  readonly scheduleVersion: string
  getAll(): readonly ParsedStore[]
  getById(storeId: string): ParsedStore | null
  getFacets(now: Date): {
    asOf: string
    scheduleVersion: string
    totalStores: number
    openNowCount: number
    locationTypes: Array<{ locationType: LocationType; count: number }>
  }
}

function computeScheduleVersion(stores: readonly ParsedStore[]): string {
  const hash = createHash('sha256')
  const sorted = [...stores].sort((a, b) => a.storeId.localeCompare(b.storeId))
  for (const store of sorted) {
    hash.update(store.storeId)
    for (const dayKey of DAY_KEYS) {
      const hours = store.openingHours[dayKey]
      hash.update(hours ? `|${hours.opensAt}-${hours.closesAt}` : '|')
    }
    hash.update('\n')
  }
  return `v1-${hash.digest('hex').slice(0, 12)}`
}

export function createStoreRepository(stores: readonly ParsedStore[]): StoreRepository {
  const frozenStores = Object.freeze([...stores])
  const byId = new Map<string, ParsedStore>()
  const locationTypeCounts = new Map<LocationType, number>()
  const scheduleVersion = computeScheduleVersion(frozenStores)

  for (const type of LOCATION_TYPES) {
    locationTypeCounts.set(type, 0)
  }

  for (const store of frozenStores) {
    if (byId.has(store.storeId)) {
      throw new Error(`Duplicate storeId detected in repository: "${store.storeId}"`)
    }
    byId.set(store.storeId, store)
    const current = locationTypeCounts.get(store.facilities.locationType) ?? 0
    locationTypeCounts.set(store.facilities.locationType, current + 1)
  }

  const orderedLocationTypes = Object.freeze(
    LOCATION_TYPES.map((locationType) =>
      Object.freeze({
        locationType,
        count: locationTypeCounts.get(locationType) ?? 0,
      }),
    ).filter((entry) => entry.count > 0),
  )

  return {
    scheduleVersion,
    getAll: () => frozenStores,
    getById: (storeId) => byId.get(storeId) ?? null,
    getFacets: (now) => {
      const openNowCount = computeOpenStoreIds(frozenStores, now.getTime()).size
      return {
        asOf: now.toISOString(),
        scheduleVersion,
        totalStores: frozenStores.length,
        openNowCount,
        locationTypes: orderedLocationTypes.map((entry) => ({ ...entry })),
      }
    },
  }
}

export function loadDefaultStoreRepository(): StoreRepository {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  const defaultPath = resolve(currentDir, '../../data/jumbo-store-data.json')
  const dataPath = process.env.STORE_DATA_PATH || defaultPath
  const rawJson = JSON.parse(readFileSync(dataPath, 'utf-8')) as unknown
  const parsedStores = parseStoreDataset(rawJson)
  return createStoreRepository(parsedStores)
}
