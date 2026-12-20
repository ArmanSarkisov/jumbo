import { describe, expect, it } from 'vitest'
import { getZonedWallClock, zonedWallClockToUtcMs } from '../src/index.js'

describe('getZonedWallClock', () => {
  it('reads Europe/Amsterdam wall clock across winter CET, summer CEST, and midnight', () => {
    // Monday 2026-01-12 23:00Z = Tuesday 2026-01-13 00:00 CET (weekdayIndex 1 = Tuesday)
    expect(getZonedWallClock(Date.parse('2026-01-12T23:00:00.000Z'))).toEqual({
      year: 2026,
      month: 1,
      day: 13,
      weekdayIndex: 1,
      hour: 0,
      minute: 0,
    })

    // Sunday 2026-07-05 12:15Z = Sunday 14:15 CEST (+02:00, weekdayIndex 6 = Sunday)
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
    // Spring-forward: 2026-03-29 clocks jump 02:00 CET (+01:00) -> 03:00 CEST (+02:00) at 01:00 UTC.
    // Nonexistent 02:30 maps to the first valid instant after the gap: 03:00 CEST = 01:00 UTC.
    const springGapMs = zonedWallClockToUtcMs(2026, 3, 29, 2, 30, 'Europe/Amsterdam')
    expect(new Date(springGapMs).toISOString()).toBe('2026-03-29T01:00:00.000Z')

    // Fall-back: 2026-10-25 clocks repeat 02:00-03:00 (00:00Z = 02:00 CEST, 01:00Z = 02:00 CET).
    // Ambiguous 02:30 selects the earlier occurrence: 02:30 CEST = 00:30 UTC.
    const fallAmbiguousMs = zonedWallClockToUtcMs(2026, 10, 25, 2, 30, 'Europe/Amsterdam')
    expect(new Date(fallAmbiguousMs).toISOString()).toBe('2026-10-25T00:30:00.000Z')
  })

  it('handles non-European IANA timezones accurately around DST transitions', () => {
    // America/New_York spring-forward: 2026-03-08 02:00 EST (-05:00) -> 03:00 EDT (-04:00) at 07:00Z
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 2, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-03-08T07:00:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 3, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-03-08T07:30:00.000Z')

    // America/New_York fall-back: 2026-11-01 clocks repeat 01:00-02:00 (05:00Z = 01:00 EDT, 06:00Z = 01:00 EST)
    expect(
      new Date(zonedWallClockToUtcMs(2026, 11, 1, 1, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-11-01T05:30:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 11, 1, 2, 30, 'America/New_York')).toISOString(),
    ).toBe('2026-11-01T07:30:00.000Z')

    // America/Los_Angeles spring-forward: 2026-03-08 02:00 PST (-08:00) -> 03:00 PDT (-07:00) at 10:00Z
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 2, 30, 'America/Los_Angeles')).toISOString(),
    ).toBe('2026-03-08T10:00:00.000Z')
    expect(
      new Date(zonedWallClockToUtcMs(2026, 3, 8, 3, 30, 'America/Los_Angeles')).toISOString(),
    ).toBe('2026-03-08T10:30:00.000Z')

    // Australia/Sydney fall-back: 2026-04-05 clocks repeat 02:00-03:00 (AEDT +11:00 -> AEST +10:00 at 16:00Z prev day)
    // Earlier occurrence of 02:30 is AEDT (+11:00) = 2026-04-04T15:30:00.000Z
    expect(
      new Date(zonedWallClockToUtcMs(2026, 4, 5, 2, 30, 'Australia/Sydney')).toISOString(),
    ).toBe('2026-04-04T15:30:00.000Z')
    // Australia/Sydney spring-forward: 2026-10-04 02:00 AEST (+10:00) -> 03:00 AEDT (+11:00) at 2026-10-03T16:00Z
    expect(
      new Date(zonedWallClockToUtcMs(2026, 10, 4, 2, 30, 'Australia/Sydney')).toISOString(),
    ).toBe('2026-10-03T16:00:00.000Z')
  })
})
