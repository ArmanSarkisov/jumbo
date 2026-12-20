import { describe, expect, it } from 'vitest'
import {
  formatDutchCityName,
  formatDutchPostalCode,
  normalizeSearchText,
  parseStoreDataset,
  sanitizeCoordinates,
} from '../src/domain/parser.js'
import { createStoreRepository, loadDefaultStoreRepository } from '../src/domain/repository.js'

describe('store parser & data sanitization', () => {
  it('loads and validates all 806 stores from jumbo-store-data.json', () => {
    const repo = loadDefaultStoreRepository()
    expect(repo.getAll()).toHaveLength(806)
  })

  it('auto-normalizes swapped NL coordinates on known anomalous stores (3154, 3725, 3629)', () => {
    const repo = loadDefaultStoreRepository()

    for (const id of ['3154', '3725', '3629']) {
      const store = repo.getById(id)
      expect(store).not.toBeNull()
      expect(store?.coordinates).not.toBeNull()
      expect(store?.coordinates?.wasNormalized).toBe(true)
      expect(store?.coordinates?.latitude).toBeGreaterThan(50.5)
      expect(store?.coordinates?.latitude).toBeLessThan(53.7)
      expect(store?.coordinates?.longitude).toBeGreaterThan(3.0)
      expect(store?.coordinates?.longitude).toBeLessThan(7.5)
      expect(store?.websiteUrl).toBeNull()
    }
  })

  it('maps (0, 0) coordinates to null so invalid locations do not plot at Null Island', () => {
    const repo = loadDefaultStoreRepository()
    const testStore = repo.getById('0042-TEST')
    expect(testStore).not.toBeNull()
    expect(testStore?.coordinates).toBeNull()

    expect(sanitizeCoordinates(0, 0, 'NL')).toBeNull()
    expect(sanitizeCoordinates(Number.NaN, 5.4, 'NL')).toBeNull()
    expect(sanitizeCoordinates(51.479272, 5.46338, 'NL')).toEqual({
      latitude: 51.479272,
      longitude: 5.46338,
      wasNormalized: false,
    })
  })

  it('formats addresses cleanly even when houseNumber is omitted', () => {
    const repo = loadDefaultStoreRepository()

    const withHouseNumber = repo.getById('3126')
    expect(withHouseNumber?.address.formattedStreet).toBe('Nederlandplein 103')
    expect(withHouseNumber?.address.formattedAddress).toBe(
      'Nederlandplein 103, 5628 AJ Eindhoven',
    )

    const withoutHouseNumber = repo.getById('3754')
    expect(withoutHouseNumber?.address.houseNumber).toBeNull()
    expect(withoutHouseNumber?.address.formattedStreet).toBe('Hortensialaan 2')
    expect(withoutHouseNumber?.address.formattedAddress).toBe(
      'Hortensialaan 2, 5582 AA Aalst (NL)',
    )
  })

  it('formats Dutch postal codes consistently', () => {
    expect(formatDutchPostalCode('5628AJ')).toBe('5628 AJ')
    expect(formatDutchPostalCode('5628 aj')).toBe('5628 AJ')
    expect(formatDutchPostalCode('1234 AB')).toBe('1234 AB')
  })

  it('normalizes Dutch city casing including particles, IJ digraphs, apostrophes, and tags', () => {
    expect(formatDutchCityName('EINDHOVEN')).toBe('Eindhoven')
    expect(formatDutchCityName('DEN HAAG')).toBe('Den Haag')
    expect(formatDutchCityName("'S-HERTOGENBOSCH")).toBe("'s-Hertogenbosch")
    expect(formatDutchCityName('CAPELLE AAN DEN IJSSEL')).toBe('Capelle aan den IJssel')
    expect(formatDutchCityName('AALST (NL)')).toBe('Aalst (NL)')
    expect(formatDutchCityName('Wanssum')).toBe('Wanssum')
  })

  it('normalizes diacritics and whitespace for search indexing', () => {
    expect(normalizeSearchText('  Café   Éindhoven ')).toBe('cafe eindhoven')
  })

  it('rejects structurally invalid datasets via Zod schema validation', () => {
    expect(() => parseStoreDataset({ stores: [{ storeId: '' }] })).toThrow()
    expect(() => parseStoreDataset({})).toThrow()
  })

  it('rejects duplicate storeId records in both parser and repository', () => {
    const repo = loadDefaultStoreRepository()
    const sample = repo.getById('3126')!

    expect(() => createStoreRepository([sample, sample])).toThrow(/Duplicate storeId/)

    const rawValidStore = {
      storeId: 'dup-1',
      name: 'Jumbo Test',
      complexNumber: 1,
      websiteURL: 'https://www.jumbo.com/winkels/test',
      facilities: sample.facilities,
      commerce: {
        inStore: { available: true },
        homeDelivery: { available: false },
        collection: { available: false },
      },
      location: {
        latitude: 51.479272,
        longitude: 5.46338,
        address: {
          street: 'Teststraat',
          houseNumber: '1',
          postalCode: '5628AJ',
          city: 'Eindhoven',
          countryCode: 'NL',
        },
      },
      openingHours: {},
    }

    expect(() => parseStoreDataset({ stores: [rawValidStore, rawValidStore] })).toThrow(
      /Duplicate storeId/,
    )
  })

  it('enforces http(s) protocol on websiteURL and rejects javascript/data URLs', () => {
    const repo = loadDefaultStoreRepository()
    const sample = repo.getById('3126')!
    const makeStore = (websiteURL?: string) => ({
      storeId: 'url-test',
      name: 'Jumbo URL Test',
      complexNumber: 1,
      websiteURL,
      facilities: sample.facilities,
      commerce: {
        inStore: { available: true },
        homeDelivery: { available: false },
        collection: { available: false },
      },
      location: {
        latitude: 51.479272,
        longitude: 5.46338,
        address: {
          street: 'Teststraat',
          postalCode: '5628AJ',
          city: 'Eindhoven',
          countryCode: 'NL',
        },
      },
      openingHours: {},
    })

    expect(parseStoreDataset({ stores: [makeStore('https://www.jumbo.com')] })).toHaveLength(1)
    expect(parseStoreDataset({ stores: [makeStore('http://www.jumbo.com')] })).toHaveLength(1)
    expect(() =>
      parseStoreDataset({ stores: [makeStore('javascript:alert(1)')] }),
    ).toThrow()
    expect(() =>
      parseStoreDataset({ stores: [makeStore('data:text/html,<script>alert(1)</script>')] }),
    ).toThrow()
  })

  it('protects repository collections against external mutation and updates scheduleVersion when hours change', () => {
    const repo = loadDefaultStoreRepository()
    const s1 = repo.getById('3126')!
    const s2 = repo.getById('3754')!
    const input = [s1]
    const customRepo = createStoreRepository(input)

    // Mutating caller input array must not affect repository
    input.push(s2)
    expect(customRepo.getAll()).toHaveLength(1)
    expect(Object.isFrozen(customRepo.getAll())).toBe(true)

    // Mutating returned facets must not affect subsequent getFacets calls
    const facetsA = customRepo.getFacets(new Date('2026-01-12T11:00:00Z'))
    facetsA.locationTypes.push({ locationType: 'HUB', count: 999 })
    facetsA.locationTypes[0]!.count = 999
    const facetsB = customRepo.getFacets(new Date('2026-01-12T11:00:00Z'))
    expect(facetsB.locationTypes).toHaveLength(1)
    expect(facetsB.locationTypes[0]?.count).toBe(1)

    // Changing opening hours must produce a distinct scheduleVersion
    const modifiedStore = {
      ...s1,
      openingHours: {
        ...s1.openingHours,
        monday: null,
      },
    }
    const modifiedRepo = createStoreRepository([modifiedStore])
    expect(modifiedRepo.scheduleVersion).not.toBe(customRepo.scheduleVersion)
  })
})
