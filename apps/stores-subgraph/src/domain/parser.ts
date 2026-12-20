import { parseDayOpeningHours } from './openingHours.js'
import { rawStoreDatasetSchema, type RawStore } from './rawSchema.js'
import { DAY_KEYS, type GeoCoordinates, type ParsedStore, type WeeklyOpeningHours } from './types.js'

const NL_LAT_MIN = 50.5
const NL_LAT_MAX = 53.7
const NL_LNG_MIN = 3.0
const NL_LNG_MAX = 7.5

const DUTCH_LOWERCASE_PARTICLES = new Set([
  'aan',
  'bij',
  'de',
  'den',
  'der',
  'en',
  'het',
  'in',
  'op',
  'te',
  'ten',
  'ter',
  'tot',
  'van',
])

/**
 * Strips diacritics and lowercases text for accent- and case-insensitive search.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Formats a Dutch postal code (`5628AJ` -> `5628 AJ`).
 */
export function formatDutchPostalCode(rawPostalCode: string): string {
  const compact = rawPostalCode.replace(/\s+/g, '').toUpperCase()
  if (/^\d{4}[A-Z]{2}$/.test(compact)) {
    return `${compact.slice(0, 4)} ${compact.slice(4)}`
  }
  return rawPostalCode.trim()
}

/**
 * Normalizes ALL-CAPS or inconsistent Dutch city names into readable title case,
 * respecting Dutch place-name particles ("aan", "den", "van"), "'s-" prefixes,
 * parentheticals like "(NL)", and hyphens.
 */
export function formatDutchCityName(rawCity: string): string {
  const trimmed = rawCity.trim()
  if (!trimmed) return ''

  // Preserve already mixed-case city names (e.g. "Wanssum", "Uithoorn", "Aalsmeer")
  const hasLowercase = /[a-z]/.test(trimmed)
  const hasUppercase = /[A-Z]/.test(trimmed)
  if (hasLowercase && hasUppercase) {
    return trimmed
  }

  return trimmed
    .toLowerCase()
    .split(' ')
    .map((word, index) => formatCityToken(word, index === 0))
    .join(' ')
}

function formatCityToken(token: string, isFirstWord: boolean): string {
  // Keep country/region tags like "(nl)" uppercase -> "(NL)"
  if (/^\([a-z]{2,3}\)$/.test(token)) {
    return token.toUpperCase()
  }

  // Handle Dutch "'s-hertogenbosch" -> "'s-Hertogenbosch"
  if (/^'s-/.test(token)) {
    const rest = token.slice(3)
    return `'s-${capitalizeHyphenated(rest)}`
  }

  // Handle Dutch "ijssel..." digraph at word start -> "IJssel..."
  if (token.startsWith('ij') && token.length > 2) {
    return `IJ${token.slice(2)}`
  }

  // Keep middle particles lowercase ("aan", "den", "van", etc.)
  if (!isFirstWord && DUTCH_LOWERCASE_PARTICLES.has(token)) {
    return token
  }

  return capitalizeHyphenated(token)
}

function capitalizeHyphenated(word: string): string {
  return word
    .split('-')
    .map((part, idx) => {
      if (!part) return part
      if (idx > 0 && DUTCH_LOWERCASE_PARTICLES.has(part)) return part
      if (part.startsWith('ij') && part.length > 2) {
        return `IJ${part.slice(2)}`
      }
      return part.charAt(0).toUpperCase() + part.slice(1)
    })
    .join('-')
}

/**
 * Normalizes store coordinates:
 * - Nullifies invalid / Null Island `(0, 0)` coordinates.
 * - Auto-repairs swapped NL latitude/longitude values (e.g., stores 3154, 3725, 3629).
 */
export function sanitizeCoordinates(
  latitude: number,
  longitude: number,
  countryCode: string,
): GeoCoordinates | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null
  }
  if (latitude === 0 && longitude === 0) {
    return null
  }
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return null
  }

  if (countryCode.toUpperCase() === 'NL') {
    const isValidNl =
      latitude >= NL_LAT_MIN &&
      latitude <= NL_LAT_MAX &&
      longitude >= NL_LNG_MIN &&
      longitude <= NL_LNG_MAX

    if (isValidNl) {
      return { latitude, longitude, wasNormalized: false }
    }

    const isSwappedNl =
      longitude >= NL_LAT_MIN &&
      longitude <= NL_LAT_MAX &&
      latitude >= NL_LNG_MIN &&
      latitude <= NL_LNG_MAX

    if (isSwappedNl) {
      return { latitude: longitude, longitude: latitude, wasNormalized: true }
    }
  }

  return { latitude, longitude, wasNormalized: false }
}

/**
 * Parses and sanitizes a single validated raw store record into a strongly-typed domain entity.
 */
export function parseStore(raw: RawStore): ParsedStore {
  const street = raw.location.address.street.trim()
  const houseNumber = raw.location.address.houseNumber?.trim() || null
  const postalCode = raw.location.address.postalCode.replace(/\s+/g, '').toUpperCase()
  const formattedPostalCode = formatDutchPostalCode(postalCode)
  const city = raw.location.address.city.trim()
  const displayCity = formatDutchCityName(city)
  const state = raw.location.address.state?.trim() || null
  const countryCode = raw.location.address.countryCode.trim().toUpperCase()

  const formattedStreet = houseNumber ? `${street} ${houseNumber}` : street
  const formattedAddress = `${formattedStreet}, ${formattedPostalCode} ${displayCity}`

  const openingHours = {} as WeeklyOpeningHours
  for (const dayKey of DAY_KEYS) {
    openingHours[dayKey] = parseDayOpeningHours(raw.openingHours[dayKey])
  }

  const normalizedName = normalizeSearchText(raw.name)
  const normalizedCity = normalizeSearchText(displayCity)
  const normalizedStreet = normalizeSearchText(formattedStreet)
  const normalizedPostal = normalizeSearchText(postalCode)
  const normalizedFormattedPostal = normalizeSearchText(formattedPostalCode)
  const normalizedState = state ? normalizeSearchText(state) : ''
  const normalizedStoreId = normalizeSearchText(raw.storeId)

  return {
    storeId: raw.storeId,
    complexNumber: raw.complexNumber,
    name: raw.name.trim(),
    websiteUrl: raw.websiteURL ?? null,
    address: {
      street,
      houseNumber,
      postalCode,
      formattedPostalCode,
      city,
      displayCity,
      state,
      countryCode,
      formattedStreet,
      formattedAddress,
    },
    coordinates: sanitizeCoordinates(
      raw.location.latitude,
      raw.location.longitude,
      countryCode,
    ),
    facilities: { ...raw.facilities },
    commerce: {
      inStore: {
        available: raw.commerce.inStore.available,
        availability: {
          startsOn: raw.commerce.inStore.availability?.startsOn ?? null,
          endsOn: raw.commerce.inStore.availability?.endsOn ?? null,
        },
      },
      homeDelivery: {
        available: raw.commerce.homeDelivery.available,
        availability: {
          startsOn: raw.commerce.homeDelivery.availability?.startsOn ?? null,
          endsOn: raw.commerce.homeDelivery.availability?.endsOn ?? null,
        },
      },
      collection: {
        available: raw.commerce.collection.available,
        availability: {
          startsOn: raw.commerce.collection.availability?.startsOn ?? null,
          endsOn: raw.commerce.collection.availability?.endsOn ?? null,
        },
      },
    },
    openingHours,
    searchIndex: {
      name: normalizedName,
      city: normalizedCity,
      street: normalizedStreet,
      postalCode: normalizedPostal,
      formattedPostalCode: normalizedFormattedPostal,
      state: normalizedState,
      storeId: normalizedStoreId,
      combined: [
        normalizedName,
        normalizedCity,
        normalizedStreet,
        normalizedPostal,
        normalizedFormattedPostal,
        normalizedState,
        normalizedStoreId,
      ]
        .filter(Boolean)
        .join(' '),
    },
  }
}

/**
 * Validates and parses the complete raw JSON dataset.
 */
export function parseStoreDataset(unknownInput: unknown): ParsedStore[] {
  const validated = rawStoreDatasetSchema.parse(unknownInput)
  const seenIds = new Set<string>()
  return validated.stores.map((raw) => {
    if (seenIds.has(raw.storeId)) {
      throw new Error(`Duplicate storeId detected in dataset: "${raw.storeId}"`)
    }
    seenIds.add(raw.storeId)
    return parseStore(raw)
  })
}
