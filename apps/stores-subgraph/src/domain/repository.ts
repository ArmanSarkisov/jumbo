import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { computeOpeningStatus } from './openingHours.js'
import { parseStoreDataset } from './parser.js'
import { LOCATION_TYPES, type LocationType, type ParsedStore } from './types.js'

export interface StoreRepository {
  getAll(): readonly ParsedStore[]
  getById(storeId: string): ParsedStore | null
  getFacets(now: Date): {
    totalStores: number
    openNowCount: number
    locationTypes: Array<{ locationType: LocationType; count: number }>
  }
}

export function createStoreRepository(stores: readonly ParsedStore[]): StoreRepository {
  const byId = new Map<string, ParsedStore>()
  const locationTypeCounts = new Map<LocationType, number>()

  for (const type of LOCATION_TYPES) {
    locationTypeCounts.set(type, 0)
  }

  for (const store of stores) {
    byId.set(store.storeId, store)
    const current = locationTypeCounts.get(store.facilities.locationType) ?? 0
    locationTypeCounts.set(store.facilities.locationType, current + 1)
  }

  const orderedLocationTypes = LOCATION_TYPES.map((locationType) => ({
    locationType,
    count: locationTypeCounts.get(locationType) ?? 0,
  })).filter((entry) => entry.count > 0)

  return {
    getAll: () => stores,
    getById: (storeId) => byId.get(storeId) ?? null,
    getFacets: (now) => {
      let openNowCount = 0
      for (const store of stores) {
        if (computeOpeningStatus(store.openingHours, now).isOpen) {
          openNowCount += 1
        }
      }
      return {
        totalStores: stores.length,
        openNowCount,
        locationTypes: orderedLocationTypes,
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
