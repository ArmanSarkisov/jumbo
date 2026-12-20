import { describe, expect, it } from 'vitest'
import {
  areStoreIdSetsEqual,
  calculateOpeningStatus,
  computeOpenStoreIds,
  createOpeningStatusEvaluator,
  isOpenAt,
  normalizeWeeklyOpeningHours,
  type StoreScheduleEntry,
  type WeeklyOpeningHoursInput,
} from '../src/index.js'

describe('calculateOpeningStatus & isOpenAt', () => {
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

  it('evaluates opening boundaries accurately on DST spring-forward and fall-back days', () => {
    const sundayWeek: WeeklyOpeningHoursInput = {
      sunday: { opensAt: '08:00', closesAt: '20:00' },
    }
    // Spring-forward Sunday 2026-03-29: 08:00 CEST = 06:00 UTC
    expect(isOpenAt(sundayWeek, Date.parse('2026-03-29T05:59:59.999Z'))).toBe(false)
    expect(isOpenAt(sundayWeek, Date.parse('2026-03-29T06:00:00.000Z'))).toBe(true)

    // Fall-back Sunday 2026-10-25: 08:00 CET = 07:00 UTC
    expect(isOpenAt(sundayWeek, Date.parse('2026-10-25T06:59:59.999Z'))).toBe(false)
    expect(isOpenAt(sundayWeek, Date.parse('2026-10-25T07:00:00.000Z'))).toBe(true)
  })

  it('evaluates overnight intervals crossing spring-forward and fall-back DST transitions', () => {
    const overnightSaturday: WeeklyOpeningHoursInput = {
      saturday: { opensAt: '22:00', closesAt: '03:30' },
      sunday: { opensAt: '09:00', closesAt: '18:00' },
    }

    // Spring-forward: Sat 2026-03-28 22:00 CET (21:00Z) -> Sun 2026-03-29 03:30 CEST (01:30Z)
    const springOpen = calculateOpeningStatus(
      overnightSaturday,
      Date.parse('2026-03-29T01:15:00.000Z'), // 03:15 CEST
    )
    expect(springOpen.isOpen).toBe(true)
    expect(springOpen.closesAt).toBe('03:30')
    expect(springOpen.closesAtInstant).toBe('2026-03-29T01:30:00.000Z')

    const springClosed = calculateOpeningStatus(
      overnightSaturday,
      Date.parse('2026-03-29T01:30:00.000Z'), // exact 03:30 CEST close
    )
    expect(springClosed.isOpen).toBe(false)
    expect(springClosed.nextOpening).toMatchObject({
      relation: 'TODAY',
      dayOfWeek: 'SUNDAY',
      opensAt: '09:00',
      instant: '2026-03-29T07:00:00.000Z',
    })

    // Fall-back: Sat 2026-10-24 22:00 CEST (20:00Z) -> Sun 2026-10-25 03:30 CET (02:30Z)
    const fallOpen = calculateOpeningStatus(
      overnightSaturday,
      Date.parse('2026-10-25T01:30:00.000Z'), // 02:30 CET (second occurrence)
    )
    expect(fallOpen.isOpen).toBe(true)
    expect(fallOpen.closesAt).toBe('03:30')
    expect(fallOpen.closesAtInstant).toBe('2026-10-25T02:30:00.000Z')

    const fallClosed = calculateOpeningStatus(
      overnightSaturday,
      Date.parse('2026-10-25T02:30:00.000Z'), // exact 03:30 CET close
    )
    expect(fallClosed.isOpen).toBe(false)
  })

  it('returns closed without opening hours when all days are missing or invalid', () => {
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

describe('computeOpenStoreIds & areStoreIdSetsEqual', () => {
  const entries: StoreScheduleEntry[] = [
    {
      storeId: 'day-store',
      openingHours: normalizeWeeklyOpeningHours({
        friday: { opensAt: '08:00', closesAt: '21:00' },
        saturday: { opensAt: '09:00', closesAt: '18:00' },
      }),
    },
    {
      storeId: 'overnight-store',
      openingHours: normalizeWeeklyOpeningHours({
        friday: { opensAt: '22:00', closesAt: '02:00' },
        saturday: { opensAt: '10:00', closesAt: '20:00' },
      }),
    },
    {
      storeId: 'closed-store',
      openingHours: normalizeWeeklyOpeningHours({}),
    },
  ]

  it('returns an empty set for empty input', () => {
    expect(computeOpenStoreIds([], Date.parse('2026-01-16T12:00:00Z')).size).toBe(0)
  })

  it('matches calculateOpeningStatus across daytime, overnight, and boundary instants', () => {
    const timestamps = [
      Date.parse('2026-01-16T12:00:00.000Z'), // Fri 13:00 CET -> day-store open
      Date.parse('2026-01-16T20:00:00.000Z'), // Fri 21:00 CET -> none open
      Date.parse('2026-01-16T21:30:00.000Z'), // Fri 22:30 CET -> overnight-store open (today overnight)
      Date.parse('2026-01-17T00:30:00.000Z'), // Sat 01:30 CET -> overnight-store open (yesterday overnight)
      Date.parse('2026-01-17T01:00:00.000Z'), // Sat 02:00 CET -> none open (exact close boundary)
    ]

    for (const ts of timestamps) {
      const evaluator = createOpeningStatusEvaluator(ts)
      const batchOpen = computeOpenStoreIds(entries, ts)
      const expectedOpen = new Set(
        entries
          .filter((entry) => calculateOpeningStatus(entry.openingHours, ts).isOpen)
          .map((entry) => entry.storeId),
      )
      expect(areStoreIdSetsEqual(batchOpen, expectedOpen)).toBe(true)

      for (const entry of entries) {
        expect(evaluator.evaluate(entry.openingHours)).toEqual(
          calculateOpeningStatus(entry.openingHours, ts),
        )
        expect(evaluator.isOpen(entry.openingHours)).toBe(
          isOpenAt(entry.openingHours, ts),
        )
      }
    }

    expect([...computeOpenStoreIds(entries, Date.parse('2026-01-16T12:00:00.000Z'))]).toEqual([
      'day-store',
    ])
    expect([...computeOpenStoreIds(entries, Date.parse('2026-01-17T00:30:00.000Z'))]).toEqual([
      'overnight-store',
    ])
  })

  it('compares store ID sets accurately by exact membership', () => {
    expect(areStoreIdSetsEqual(new Set(['1', '2']), new Set(['2', '1']))).toBe(true)
    expect(areStoreIdSetsEqual(new Set(['1', '2']), new Set(['1']))).toBe(false)
    expect(areStoreIdSetsEqual(new Set(['1', '2']), new Set(['1', '3']))).toBe(false)
  })
})
