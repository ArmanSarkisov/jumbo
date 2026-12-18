import { describe, expect, it } from 'vitest'
import {
  formatDutchCityName,
  formatDutchPostalCode,
  normalizeSearchText,
  parseStoreDataset,
  sanitizeCoordinates,
} from '../src/domain/parser.js'
import { loadDefaultStoreRepository } from '../src/domain/repository.js'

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
})
