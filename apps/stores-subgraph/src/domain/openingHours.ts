import {
  DEFAULT_STORE_TIMEZONE,
  calculateOpeningStatus,
  createOpeningStatusEvaluator,
  isOpenAt,
  parseAtOverrideMs,
  parseDayOpeningHours,
  parseWallClockTime,
  type OpeningStatus,
  type OpeningStatusEvaluator,
  type WeeklyOpeningHours,
} from '@jumbo/opening-hours'

export {
  DEFAULT_STORE_TIMEZONE,
  calculateOpeningStatus,
  createOpeningStatusEvaluator,
  isOpenAt,
  parseAtOverrideMs,
  parseDayOpeningHours,
  parseWallClockTime,
  type OpeningStatusEvaluator,
}

export function computeOpeningStatus(
  openingHours: WeeklyOpeningHours,
  now: Date = new Date(),
): OpeningStatus {
  return calculateOpeningStatus(openingHours, now.getTime(), DEFAULT_STORE_TIMEZONE)
}
