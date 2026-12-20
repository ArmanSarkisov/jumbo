import type {
  DayOpeningHours,
  RawDayOpeningHours,
  WeeklyOpeningHours,
  WeeklyOpeningHoursInput,
} from './types.js'

const HH_MM_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?:Z|[+-]\d{2}:\d{2})?$/

/**
 * Extracts clean wall-clock `HH:MM` and minutes since midnight from strings
 * like `"08:00+01:00"`, `"08:00Z"`, or `"08:00"`. Returns `null` if invalid.
 */
export function parseWallClockTime(
  rawTime: string | null | undefined,
): { formatted: string; minutes: number } | null {
  if (!rawTime) return null
  const match = HH_MM_PATTERN.exec(rawTime.trim())
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  return {
    formatted: `${match[1]}:${match[2]}`,
    minutes: hours * 60 + minutes,
  }
}

/**
 * Parses a single day's opening hours entry.
 * - Missing/incomplete endpoints (e.g., `{}` or `{ closesAt: "00:01+01:00" }`) -> `null` (closed).
 * - Equal endpoints (e.g., `00:00`–`00:00`) -> `null` (closed).
 * - `closesAt < opensAt` -> valid overnight interval closing on the following calendar day.
 */
export function parseDayOpeningHours(
  raw: DayOpeningHours | RawDayOpeningHours | null | undefined,
): DayOpeningHours | null {
  if (!raw) return null
  if (
    'opensAtMinutes' in raw &&
    typeof raw.opensAtMinutes === 'number' &&
    typeof raw.closesAtMinutes === 'number'
  ) {
    if (raw.opensAtMinutes === raw.closesAtMinutes) return null
    return raw
  }

  if (!raw.opensAt || !raw.closesAt) {
    return null
  }
  const opens = parseWallClockTime(raw.opensAt)
  const closes = parseWallClockTime(raw.closesAt)
  if (!opens || !closes || opens.minutes === closes.minutes) {
    return null
  }

  return {
    opensAt: opens.formatted,
    closesAt: closes.formatted,
    opensAtMinutes: opens.minutes,
    closesAtMinutes: closes.minutes,
    isOvernight: closes.minutes < opens.minutes,
  }
}

export function normalizeWeeklyOpeningHours(
  input: WeeklyOpeningHoursInput,
): WeeklyOpeningHours {
  return {
    monday: parseDayOpeningHours(input.monday),
    tuesday: parseDayOpeningHours(input.tuesday),
    wednesday: parseDayOpeningHours(input.wednesday),
    thursday: parseDayOpeningHours(input.thursday),
    friday: parseDayOpeningHours(input.friday),
    saturday: parseDayOpeningHours(input.saturday),
    sunday: parseDayOpeningHours(input.sunday),
  }
}

/**
 * Safely parses an optional ISO timestamp override (`?at=<ISO>`), returning `null` if invalid.
 */
export function parseAtOverrideMs(at?: string | null): number | null {
  if (!at || !at.trim()) return null
  const parsed = Date.parse(at.trim())
  return Number.isFinite(parsed) ? parsed : null
}
