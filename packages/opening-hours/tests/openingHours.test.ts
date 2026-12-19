import { describe, expect, it } from 'vitest'
import {
  calculateOpeningStatus,
  isOpenAt,
  parseDayOpeningHours,
  zonedWallClockToUtcMs,
  type WeeklyOpeningHoursInput,
} from '../src/index.js'

describe('@jumbo/opening-hours shared rules', () => {
  const standardWeek: WeeklyOpeningHoursInput = {
    monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    tuesday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    wednesday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    thursday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    friday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    saturday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
    sunday: {},
  }

  it('uses half-open [opensAt, closesAt) intervals down to the millisecond', () => {
    // Monday 2026-01-12 20:59:59.999 CET (+01:00) = 19:59:59.999Z -> OPEN
    const justBeforeClose = Date.parse('2026-01-12T19:59:59.999Z')
    const statusBefore = calculateOpeningStatus(standardWeek, justBeforeClose)
    expect(statusBefore.isOpen).toBe(true)
    expect(statusBefore.closesAt).toBe('21:00')
    expect(statusBefore.closesAtInstant).toBe('2026-01-12T20:00:00.000Z')
    expect(isOpenAt(standardWeek, justBeforeClose)).toBe(true)

    // Monday 2026-01-12 21:00:00.000 CET (+01:00) = 20:00:00.000Z -> CLOSED
    const exactClose = Date.parse('2026-01-12T20:00:00.000Z')
    const statusAtClose = calculateOpeningStatus(standardWeek, exactClose)
    expect(statusAtClose.isOpen).toBe(false)
    expect(statusAtClose.nextOpening).toMatchObject({
      relation: 'TOMORROW',
      dayOfWeek: 'TUESDAY',
      opensAt: '08:00',
      daysAhead: 1,
      instant: '2026-01-13T07:00:00.000Z',
    })
    expect(isOpenAt(standardWeek, exactClose)).toBe(false)
  })

  it('flips "Tomorrow" to "Today" at Amsterdam midnight', () => {
    // Monday 2026-01-12 23:59:59.999 CET = 22:59:59.999Z -> Tomorrow at 08:00
    const beforeMidnight = Date.parse('2026-01-12T22:59:59.999Z')
    expect(calculateOpeningStatus(standardWeek, beforeMidnight).nextOpening).toMatchObject({
      relation: 'TOMORROW',
      dayOfWeek: 'TUESDAY',
      opensAt: '08:00',
      daysAhead: 1,
    })

    // Tuesday 2026-01-13 00:00:00.000 CET = 23:00:00.000Z -> Today at 08:00
    const atMidnight = Date.parse('2026-01-12T23:00:00.000Z')
    expect(calculateOpeningStatus(standardWeek, atMidnight).nextOpening).toMatchObject({
      relation: 'TODAY',
      dayOfWeek: 'TUESDAY',
      opensAt: '08:00',
      daysAhead: 0,
    })
  })

  it('supports overnight intervals extending past midnight into the next day', () => {
    const overnightHours: WeeklyOpeningHoursInput = {
      friday: { opensAt: '22:00', closesAt: '02:00' },
      saturday: { opensAt: '09:00', closesAt: '18:00' },
    }

    // Saturday 2026-01-17 01:30 CET = 00:30Z -> still OPEN from Friday's overnight interval
    const saturdayEarly = Date.parse('2026-01-17T00:30:00.000Z')
    const openStatus = calculateOpeningStatus(overnightHours, saturdayEarly)
    expect(openStatus.isOpen).toBe(true)
    expect(openStatus.closesAt).toBe('02:00')
    expect(openStatus.closesAtInstant).toBe('2026-01-17T01:00:00.000Z')

    // Saturday 2026-01-17 02:00 CET = 01:00Z -> CLOSED, opens Today at 09:00
    const atOvernightClose = Date.parse('2026-01-17T01:00:00.000Z')
    const closedStatus = calculateOpeningStatus(overnightHours, atOvernightClose)
    expect(closedStatus.isOpen).toBe(false)
    expect(closedStatus.nextOpening).toMatchObject({
      relation: 'TODAY',
      dayOfWeek: 'SATURDAY',
      opensAt: '09:00',
      daysAhead: 0,
    })
  })

  it('handles Sunday closed rollover to Monday cleanly', () => {
    // Saturday 2026-01-17 20:00 CET = 19:00Z -> Sunday closed -> Monday at 08:00
    const satEvening = Date.parse('2026-01-17T19:00:00.000Z')
    expect(calculateOpeningStatus(standardWeek, satEvening).nextOpening).toMatchObject({
      relation: 'UPCOMING_DAY',
      dayOfWeek: 'MONDAY',
      opensAt: '08:00',
      daysAhead: 2,
      instant: '2026-01-19T07:00:00.000Z',
    })
  })

  it('handles both Amsterdam DST transitions (spring-forward gap and fall-back ambiguity)', () => {
    // Spring-forward: 2026-03-29 clocks jump 02:00 CET (+01:00) -> 03:00 CEST (+02:00) at 01:00 UTC.
    // Nonexistent 02:30 maps to the first valid instant after the gap: 03:00 CEST = 01:00 UTC.
    const springGapMs = zonedWallClockToUtcMs(2026, 3, 29, 2, 30, 'Europe/Amsterdam')
    expect(new Date(springGapMs).toISOString()).toBe('2026-03-29T01:00:00.000Z')

    // Store opening at 08:00 on DST spring-forward Sunday opens at 06:00 UTC (+02:00 CEST)
    const dstSpringWeek: WeeklyOpeningHoursInput = {
      sunday: { opensAt: '08:00', closesAt: '20:00' },
    }
    expect(isOpenAt(dstSpringWeek, Date.parse('2026-03-29T05:59:59.999Z'))).toBe(false)
    expect(isOpenAt(dstSpringWeek, Date.parse('2026-03-29T06:00:00.000Z'))).toBe(true)

    // Fall-back: 2026-10-25 clocks repeat 02:00-03:00 (00:00Z = 02:00 CEST, 01:00Z = 02:00 CET).
    // Ambiguous 02:30 selects the earlier occurrence: 02:30 CEST = 00:30 UTC.
    const fallAmbiguousMs = zonedWallClockToUtcMs(2026, 10, 25, 2, 30, 'Europe/Amsterdam')
    expect(new Date(fallAmbiguousMs).toISOString()).toBe('2026-10-25T00:30:00.000Z')

    // Store opening at 08:00 on fall-back Sunday opens at 07:00 UTC (+01:00 CET)
    expect(isOpenAt(dstSpringWeek, Date.parse('2026-10-25T06:59:59.999Z'))).toBe(false)
    expect(isOpenAt(dstSpringWeek, Date.parse('2026-10-25T07:00:00.000Z'))).toBe(true)
  })

  it('treats missing, partial, and equal endpoints as closed without infinite loops', () => {
    expect(parseDayOpeningHours({})).toBeNull()
    expect(parseDayOpeningHours({ closesAt: '00:01+01:00' })).toBeNull()
    expect(parseDayOpeningHours({ opensAt: '08:00', closesAt: '08:00' })).toBeNull()

    const emptyWeek: WeeklyOpeningHoursInput = {
      monday: { closesAt: '00:01+01:00' },
      tuesday: {},
    }
    const status = calculateOpeningStatus(emptyWeek, Date.parse('2026-01-12T11:00:00Z'))
    expect(status.isOpen).toBe(false)
    expect(status.hasOpeningHours).toBe(false)
    expect(status.nextOpening).toBeNull()
  })
})
