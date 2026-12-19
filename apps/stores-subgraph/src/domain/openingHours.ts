import {
  DEFAULT_STORE_TIMEZONE,
  calculateOpeningStatus,
  getZonedWallClock,
  isOpenAt,
  parseAtOverrideMs,
  parseDayOpeningHours,
  parseWallClockTime,
  type OpeningStatus,
  type WeeklyOpeningHours,
} from '@jumbo/opening-hours'

export {
  DEFAULT_STORE_TIMEZONE,
  calculateOpeningStatus,
  isOpenAt,
  parseAtOverrideMs,
  parseDayOpeningHours,
  parseWallClockTime,
}

export function getAmsterdamWallClock(now: Date): {
  dayIndex: number
  minutesSinceMidnight: number
} {
  const wall = getZonedWallClock(now.getTime(), DEFAULT_STORE_TIMEZONE)
  return {
    dayIndex: wall.weekdayIndex,
    minutesSinceMidnight: wall.hour * 60 + wall.minute,
  }
}

export function computeOpeningStatus(
  openingHours: WeeklyOpeningHours,
  now: Date = new Date(),
): OpeningStatus {
  return calculateOpeningStatus(openingHours, now.getTime(), DEFAULT_STORE_TIMEZONE)
}

export function resolveEvaluationDate(at?: string | null): Date {
  const parsedMs = parseAtOverrideMs(at)
  return parsedMs !== null ? new Date(parsedMs) : new Date()
}
