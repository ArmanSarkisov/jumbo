import { describe, expect, it } from 'vitest'
import {
  normalizeWeeklyOpeningHours,
  parseAtOverrideMs,
  parseDayOpeningHours,
  parseWallClockTime,
} from '../src/index.js'

describe('parseWallClockTime', () => {
  it('parses plain, UTC, and timezone-offset HH:MM strings', () => {
    expect(parseWallClockTime('08:00')).toEqual({ formatted: '08:00', minutes: 480 })
    expect(parseWallClockTime('21:30Z')).toEqual({ formatted: '21:30', minutes: 1290 })
    expect(parseWallClockTime(' 07:15+01:00 ')).toEqual({ formatted: '07:15', minutes: 435 })
    expect(parseWallClockTime('00:00-02:00')).toEqual({ formatted: '00:00', minutes: 0 })
  })

  it('returns null for missing or invalid time strings', () => {
    expect(parseWallClockTime(null)).toBeNull()
    expect(parseWallClockTime(undefined)).toBeNull()
    expect(parseWallClockTime('')).toBeNull()
    expect(parseWallClockTime('8:00')).toBeNull()
    expect(parseWallClockTime('24:00')).toBeNull()
    expect(parseWallClockTime('12:60')).toBeNull()
    expect(parseWallClockTime('not-a-time')).toBeNull()
  })
})

describe('parseDayOpeningHours', () => {
  it('parses same-day and overnight intervals', () => {
    expect(
      parseDayOpeningHours({ opensAt: '08:00+01:00', closesAt: '21:00+01:00' }),
    ).toEqual({
      opensAt: '08:00',
      closesAt: '21:00',
      opensAtMinutes: 480,
      closesAtMinutes: 1260,
      isOvernight: false,
    })

    expect(parseDayOpeningHours({ opensAt: '22:00', closesAt: '02:00' })).toEqual({
      opensAt: '22:00',
      closesAt: '02:00',
      opensAtMinutes: 1320,
      closesAtMinutes: 120,
      isOvernight: true,
    })
  })

  it('treats missing, partial, invalid, and equal endpoints as closed', () => {
    expect(parseDayOpeningHours(null)).toBeNull()
    expect(parseDayOpeningHours({})).toBeNull()
    expect(parseDayOpeningHours({ closesAt: '00:01+01:00' })).toBeNull()
    expect(parseDayOpeningHours({ opensAt: '08:00', closesAt: '08:00' })).toBeNull()
    expect(parseDayOpeningHours({ opensAt: 'bad', closesAt: '21:00' })).toBeNull()
  })

  it('passes through already-normalized DayOpeningHours and rejects equal minute bounds', () => {
    const normalized = {
      opensAt: '09:00',
      closesAt: '18:00',
      opensAtMinutes: 540,
      closesAtMinutes: 1080,
      isOvernight: false,
    }
    expect(parseDayOpeningHours(normalized)).toBe(normalized)

    expect(
      parseDayOpeningHours({
        opensAt: '09:00',
        closesAt: '09:00',
        opensAtMinutes: 540,
        closesAtMinutes: 540,
        isOvernight: false,
      }),
    ).toBeNull()
  })
})

describe('normalizeWeeklyOpeningHours', () => {
  it('normalizes all seven days and defaults omitted days to null', () => {
    const weekly = normalizeWeeklyOpeningHours({
      monday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
      sunday: {},
    })

    expect(weekly.monday).toEqual({
      opensAt: '08:00',
      closesAt: '20:00',
      opensAtMinutes: 480,
      closesAtMinutes: 1200,
      isOvernight: false,
    })
    expect(weekly.tuesday).toBeNull()
    expect(weekly.sunday).toBeNull()
  })
})

describe('parseAtOverrideMs', () => {
  it('parses valid ISO timestamps and rejects empty or invalid values', () => {
    expect(parseAtOverrideMs('2026-01-12T11:00:00Z')).toBe(Date.parse('2026-01-12T11:00:00Z'))
    expect(parseAtOverrideMs('  2026-01-12T11:00:00+01:00  ')).toBe(
      Date.parse('2026-01-12T10:00:00Z'),
    )
    expect(parseAtOverrideMs(null)).toBeNull()
    expect(parseAtOverrideMs(undefined)).toBeNull()
    expect(parseAtOverrideMs('   ')).toBeNull()
    expect(parseAtOverrideMs('not-a-date')).toBeNull()
  })
})
