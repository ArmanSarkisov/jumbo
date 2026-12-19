import { describe, expect, it } from 'vitest'
import {
  computeOpeningStatus,
  parseDayOpeningHours,
  parseWallClockTime,
} from '../src/domain/openingHours.js'
import { loadDefaultStoreRepository } from '../src/domain/repository.js'
import type { WeeklyOpeningHours } from '../src/domain/types.js'

function makeHours(
  overrides: Partial<Record<keyof WeeklyOpeningHours, { opensAt?: string; closesAt?: string }>>,
): WeeklyOpeningHours {
  return {
    monday: parseDayOpeningHours(overrides.monday),
    tuesday: parseDayOpeningHours(overrides.tuesday),
    wednesday: parseDayOpeningHours(overrides.wednesday),
    thursday: parseDayOpeningHours(overrides.thursday),
    friday: parseDayOpeningHours(overrides.friday),
    saturday: parseDayOpeningHours(overrides.saturday),
    sunday: parseDayOpeningHours(overrides.sunday),
  }
}

describe('openingHours engine', () => {
  it('parses +01:00 and Z wall-clock strings, supports overnight, and ignores incomplete or equal intervals', () => {
    expect(parseWallClockTime('08:00+01:00')).toEqual({ formatted: '08:00', minutes: 480 })
    expect(parseWallClockTime('20:30Z')).toEqual({ formatted: '20:30', minutes: 1230 })
    expect(parseDayOpeningHours({ closesAt: '00:01+01:00' })).toBeNull()
    expect(parseDayOpeningHours({})).toBeNull()
    expect(parseDayOpeningHours({ opensAt: '08:00+01:00', closesAt: '08:00+01:00' })).toBeNull()
    expect(parseDayOpeningHours({ opensAt: '22:00+01:00', closesAt: '02:00+01:00' })).toMatchObject({
      opensAt: '22:00',
      closesAt: '02:00',
      isOvernight: true,
    })
  })

  it('marks store open during opening hours and closed at exact closing minute', () => {
    const hours = makeHours({
      monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
      tuesday: { opensAt: '09:00+01:00', closesAt: '21:00+01:00' },
    })

    // Monday 2026-01-12 08:00 CET (+01:00) -> 07:00 UTC -> OPEN
    const atOpen = computeOpeningStatus(hours, new Date('2026-01-12T07:00:00Z'))
    expect(atOpen.isOpen).toBe(true)
    expect(atOpen.closesAt).toBe('21:00')
    expect(atOpen.nextOpening).toBeNull()

    // Monday 2026-01-12 21:00 CET (+01:00) -> 20:00 UTC -> CLOSED, opens Tomorrow at 09:00
    const atClose = computeOpeningStatus(hours, new Date('2026-01-12T20:00:00Z'))
    expect(atClose.isOpen).toBe(false)
    expect(atClose.nextOpening).toMatchObject({
      relation: 'TOMORROW',
      dayOfWeek: 'TUESDAY',
      opensAt: '09:00',
      daysAhead: 1,
    })
  })

  it('returns TODAY when checked before opening time on an open day', () => {
    const hours = makeHours({
      monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    })

    // Monday 2026-01-12 06:30 CET -> 05:30 UTC
    const status = computeOpeningStatus(hours, new Date('2026-01-12T05:30:00Z'))
    expect(status.isOpen).toBe(false)
    expect(status.nextOpening).toMatchObject({
      relation: 'TODAY',
      dayOfWeek: 'MONDAY',
      opensAt: '08:00',
      daysAhead: 0,
    })
  })

  it('skips closed days across the weekend and reports UPCOMING_DAY', () => {
    const hours = makeHours({
      monday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
      saturday: { opensAt: '08:00+01:00', closesAt: '19:00+01:00' },
      sunday: {},
    })

    // Saturday 2026-01-17 20:00 CET -> 19:00 UTC -> Sunday is closed -> opens Monday at 08:00
    const status = computeOpeningStatus(hours, new Date('2026-01-17T19:00:00Z'))
    expect(status.isOpen).toBe(false)
    expect(status.nextOpening).toMatchObject({
      relation: 'UPCOMING_DAY',
      dayOfWeek: 'MONDAY',
      opensAt: '08:00',
      daysAhead: 2,
    })
  })

  it('handles summer CEST (+02:00) daylight saving time accurately in Europe/Amsterdam', () => {
    const hours = makeHours({
      monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    })

    // Monday 2026-07-13 08:15 CEST (+02:00) -> 06:15 UTC -> must be OPEN
    const summerMorning = computeOpeningStatus(hours, new Date('2026-07-13T06:15:00Z'))
    expect(summerMorning.isOpen).toBe(true)
    expect(summerMorning.closesAt).toBe('21:00')

    // Monday 2026-07-13 21:05 CEST (+02:00) -> 19:05 UTC -> must be CLOSED
    const summerEvening = computeOpeningStatus(hours, new Date('2026-07-13T19:05:00Z'))
    expect(summerEvening.isOpen).toBe(false)
  })

  it('does not loop infinitely on stores with partial or missing opening hours (3071, 0042-TEST)', () => {
    const repo = loadDefaultStoreRepository()

    const partialStore = repo.getById('3071')
    expect(partialStore).not.toBeNull()
    const partialStatus = computeOpeningStatus(
      partialStore!.openingHours,
      new Date('2026-01-12T12:00:00Z'),
    )
    expect(partialStatus.isOpen).toBe(false)
    expect(partialStatus.hasOpeningHours).toBe(false)
    expect(partialStatus.nextOpening).toBeNull()

    const emptyStore = repo.getById('0042-TEST')
    expect(emptyStore).not.toBeNull()
    const emptyStatus = computeOpeningStatus(
      emptyStore!.openingHours,
      new Date('2026-01-12T12:00:00Z'),
    )
    expect(emptyStatus.isOpen).toBe(false)
    expect(emptyStatus.hasOpeningHours).toBe(false)
    expect(emptyStatus.nextOpening).toBeNull()
  })
})
