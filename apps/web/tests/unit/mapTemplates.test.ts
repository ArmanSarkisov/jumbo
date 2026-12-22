import type L from 'leaflet'
import { describe, expect, it } from 'vitest'
import type { StoreMapPinItem } from '../../app/utils/liveStoreStatus'
import { createStorePinIcon, hasPinStatusChanged } from '../../app/utils/mapTemplates'

function createMockLeaflet() {
  return {
    divIcon: (options: L.DivIconOptions) => options as unknown as L.DivIcon,
  } as unknown as typeof L
}

function makePin(overrides: Partial<StoreMapPinItem> = {}): StoreMapPinItem {
  return {
    storeId: '3126',
    name: 'Jumbo Eindhoven Nederlandplein',
    displayCity: 'Eindhoven',
    formattedAddress: 'Nederlandplein 100, 5628 AJ Eindhoven',
    locationType: 'SUPERMARKET',
    latitude: 51.47,
    longitude: 5.47,
    isOpen: true,
    hasOpeningHours: true,
    closesAt: '21:00',
    closesAtInstant: '2026-01-12T20:00:00.000Z',
    nextOpening: null,
    ...overrides,
  }
}

describe('mapTemplates pin icon and status diffing', () => {
  it('renders distinct dot colors and classes for open, closed, and unknown states', () => {
    const leaflet = createMockLeaflet()

    const openIcon = createStorePinIcon(leaflet, 'open', false) as unknown as L.DivIconOptions
    const closedIcon = createStorePinIcon(leaflet, 'closed', false) as unknown as L.DivIconOptions
    const unknownIcon = createStorePinIcon(leaflet, 'unknown', false) as unknown as L.DivIconOptions

    expect(openIcon.className).toContain('jumbo-map-pin--open')
    expect(openIcon.html).toContain('var(--color-jumbo-open)')

    expect(closedIcon.className).toContain('jumbo-map-pin--closed')
    expect(closedIcon.html).toContain('var(--color-jumbo-closed)')

    expect(unknownIcon.className).toContain('jumbo-map-pin--unknown')
    expect(unknownIcon.html).toContain('var(--color-jumbo-muted)')
    expect(unknownIcon.html).not.toContain('var(--color-jumbo-closed)')
  })

  it('detects changes in hasOpeningHours as a pin status transition', () => {
    const closedWithHours = makePin({ isOpen: false, hasOpeningHours: true, closesAt: null })
    const unknownHours = makePin({ isOpen: false, hasOpeningHours: false, closesAt: null })

    expect(hasPinStatusChanged(closedWithHours, unknownHours)).toBe(true)
    expect(hasPinStatusChanged(unknownHours, unknownHours)).toBe(false)
  })
})
