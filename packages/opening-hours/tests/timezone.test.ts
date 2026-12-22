import { describe, expect, it } from 'vitest'
import { getZonedWallClock, zonedWallClockToUtcMs } from '../src/index.js'

describe('getZonedWallClock', () => {
  it('reads Europe/Amsterdam wall clock across winter CET, summer CEST, and midnight', () => {
    expect(getZonedWallClock(Date.parse('2026-01-12T23:00:00.000Z'))).toEqual({
      year: 2026,
      month: 1,
      day: 13,
      weekdayIndex: 1,
      hour: 0,
      minute: 0,
    })

    expect(getZonedWallClock(Date.parse('2026-07-05T12:15:00.000Z'))).toEqual({
      year: 2026,
      month: 7,
      day: 5,
      weekdayIndex: 6,
      hour: 14,
      minute: 15,
    })
  })
})

describe('zonedWallClockToUtcMs', () => {
  it('converts standard winter CET and summer CEST wall-clock times to UTC', () => {
    expect(new Date(zonedWallClockToUtcMs(2026, 1, 12, 8, 0)).toISOString()).toBe(
      '2026-01-12T07:00:00.000Z',
    )
    expect(new Date(zonedWallClockToUtcMs(2026, 7, 5, 8, 0)).toISOString()).toBe(
      '2026-07-05T06:00:00.000Z',
    )
  })

  it('handles both Amsterdam DST transitions (spring-forward gap and fall-back ambiguity)', () => {
    const springGapMs = zonedWallClockToUtcMs(2026, 3, 29, 2, 30, 'Europe/Amsterdam')
    expect(new Date(springGapMs).toISOString()).toBe('2026-03-29T01:00:00.000Z')

    const fallAmbiguousMs = zonedWallClockToUtcMs(2026, 10, 25, 2, 30, 'Europe/Amsterdam')
    expect(new Date(fallAmbiguousMs).toISOString()).toBe('2026-10-25T00:30:00.000Z')
  })

  it('handles non-European IANA timezones accurately around DST transitions', () => {
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 2, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-03-08T07:00:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 3, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-03-08T07:30:00.000Z')

    expect(
      new Date(zonedWallClockToUtcMs(2026, 11, 1, 1, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-11-01T05:30:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 11, 1, 2, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-11-01T07:30:00.000Z')

    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 2, 30, 'America/Los_Angeles')).toISOString(),
    ).toBe('2026-03-08T10:00:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 3, 30, 'America/Los_Angeles')).toISOString(),
    ).toBe('2026-03-08T10:30:00.000Z')

    expect(
      new Date(zonedWallClockToUtcMs(2026, 4, 5, 2, 30, 'Australia/Sydney')).toISOString(),
    ).toBe('2026-04-04T15:30:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 10, 4, 2, 30, 'Australia/Sydney')).toISOString(),
    ).toBe('2026-10-03T16:00:00.000Z')
  })
})
