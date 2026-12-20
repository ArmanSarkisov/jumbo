import { describe, expect, it } from 'vitest'
import {
  applyLiveStatusToMapPins,
  deriveLiveMapPinsState,
  getAmsterdamDateKey,
  type StoreMapPinItem,
} from '../../app/utils/liveStoreStatus'

const sampleHours = {
  monday: { opensAt: '08:00', closesAt: '21:00' },
  tuesday: { opensAt: '08:00', closesAt: '21:00' },
  wednesday: { opensAt: '08:00', closesAt: '21:00' },
}

function createOpenPin(): StoreMapPinItem {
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
  }
}

describe('applyLiveStatusToMapPins fast-path (CR-003)', () => {
  it('skips recalculation before closesAtInstant on the same Amsterdam day and preserves array ref', () => {
    const pins = [createOpenPin()]
    const nowMs = Date.parse('2026-01-12T19:59:00.000Z') // 20:59 CET
    const sameDayKey = getAmsterdamDateKey(nowMs)

    const result = applyLiveStatusToMapPins({
      pins,
      nowMs,
      openNowOnly: false,
      previousAmsterdamDayKey: sameDayKey,
      getHoursByStoreId: () => sampleHours,
    })

    expect(result.recalculatedCount).toBe(0)
    expect(result.changed).toBe(false)
    expect(result.pins).toBe(pins)
  })

  it('recalculates at exact 21:00 boundary and removes pin when openNowOnly is true', () => {
    const pins = [createOpenPin()]
    const closingMs = Date.parse('2026-01-12T20:00:00.000Z') // 21:00 CET
    const sameDayKey = getAmsterdamDateKey(closingMs)

    const allResult = applyLiveStatusToMapPins({
      pins,
      nowMs: closingMs,
      openNowOnly: false,
      previousAmsterdamDayKey: sameDayKey,
      getHoursByStoreId: () => sampleHours,
    })

    expect(allResult.recalculatedCount).toBe(1)
    expect(allResult.changed).toBe(true)
    expect(allResult.pins[0]?.isOpen).toBe(false)
    expect(allResult.pins[0]?.nextOpening?.relation).toBe('TOMORROW')

    const openOnlyResult = applyLiveStatusToMapPins({
      pins,
      nowMs: closingMs,
      openNowOnly: true,
      previousAmsterdamDayKey: sameDayKey,
      getHoursByStoreId: () => sampleHours,
    })

    expect(openOnlyResult.pins).toHaveLength(0)
    expect(openOnlyResult.changed).toBe(true)
  })

  it('recalculates closed pins across Amsterdam midnight to flip TOMORROW to TODAY', () => {
    const closedMondayEvening: StoreMapPinItem = {
      ...createOpenPin(),
      isOpen: false,
      closesAt: null,
      closesAtInstant: null,
      nextOpening: {
        relation: 'TOMORROW',
        dayOfWeek: 'TUESDAY',
        opensAt: '08:00',
        daysAhead: 1,
        instant: '2026-01-13T07:00:00.000Z',
      },
    }

    const mondayDayKey = getAmsterdamDateKey(Date.parse('2026-01-12T22:30:00.000Z'))
    const tuesdayMidnightMs = Date.parse('2026-01-12T23:00:00.000Z') // 00:00 CET Tuesday

    const result = applyLiveStatusToMapPins({
      pins: [closedMondayEvening],
      nowMs: tuesdayMidnightMs,
      openNowOnly: false,
      previousAmsterdamDayKey: mondayDayKey,
      getHoursByStoreId: () => sampleHours,
    })

    expect(result.recalculatedCount).toBe(1)
    expect(result.changed).toBe(true)
    expect(result.pins[0]?.nextOpening?.relation).toBe('TODAY')
  })
})

describe('deriveLiveMapPinsState', () => {
  it('passes raw pins through before mount and reuses previous cache reference on quiet ticks', () => {
    const rawPins = [createOpenPin()]
    const beforeMount = deriveLiveMapPinsState({
      rawPins,
      isMounted: false,
      nowMs: Date.parse('2026-01-12T19:58:00.000Z'),
      openNowOnly: false,
      previous: undefined,
      getHoursByStoreId: () => sampleHours,
    })

    expect(beforeMount.pins).toBe(rawPins)
    expect(beforeMount.amsterdamDayKey).toBeNull()

    const firstMounted = deriveLiveMapPinsState({
      rawPins,
      isMounted: true,
      nowMs: Date.parse('2026-01-12T19:58:00.000Z'),
      openNowOnly: false,
      previous: beforeMount,
      getHoursByStoreId: () => sampleHours,
    })

    expect(firstMounted.amsterdamDayKey).toBe('2026-01-12')

    const quietTick = deriveLiveMapPinsState({
      rawPins,
      isMounted: true,
      nowMs: Date.parse('2026-01-12T19:59:00.000Z'),
      openNowOnly: false,
      previous: firstMounted,
      getHoursByStoreId: () => sampleHours,
    })

    expect(quietTick).toBe(firstMounted)
  })

  it('recomputes when crossing closing boundary or when openNowOnly toggles', () => {
    const rawPins = [createOpenPin()]
    const openState = deriveLiveMapPinsState({
      rawPins,
      isMounted: true,
      nowMs: Date.parse('2026-01-12T19:59:00.000Z'),
      openNowOnly: false,
      previous: undefined,
      getHoursByStoreId: () => sampleHours,
    })

    const closedState = deriveLiveMapPinsState({
      rawPins,
      isMounted: true,
      nowMs: Date.parse('2026-01-12T20:00:00.000Z'),
      openNowOnly: false,
      previous: openState,
      getHoursByStoreId: () => sampleHours,
    })

    expect(closedState).not.toBe(openState)
    expect(closedState.pins[0]?.isOpen).toBe(false)

    const filteredState = deriveLiveMapPinsState({
      rawPins,
      isMounted: true,
      nowMs: Date.parse('2026-01-12T20:00:00.000Z'),
      openNowOnly: true,
      previous: closedState,
      getHoursByStoreId: () => sampleHours,
    })

    expect(filteredState.pins).toHaveLength(0)
  })
})
