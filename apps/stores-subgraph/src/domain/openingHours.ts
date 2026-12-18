import {
  DAY_KEYS,
  DAYS_OF_WEEK,
  type DayOpeningHours,
  type OpeningStatus,
  type WeeklyOpeningHours,
} from './types.js'

const STORE_TIMEZONE = 'Europe/Amsterdam'
const HH_MM_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?:Z|[+-]\d{2}:\d{2})?$/

const WEEKDAY_TO_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
}

const amsterdamDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: STORE_TIMEZONE,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/**
 * Extracts clean wall-clock `HH:MM` and minutes since midnight from raw strings
 * like `"08:00+01:00"` or `"08:00Z"`. Returns `null` if invalid.
 */
export function parseWallClockTime(
  rawTime: string | undefined,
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
 * Entries missing either `opensAt` or `closesAt` (such as `{}` or `{ closesAt: "00:01+01:00" }`)
 * or having invalid/non-positive intervals are treated as closed (`null`).
 */
export function parseDayOpeningHours(
  raw: { opensAt?: string; closesAt?: string } | undefined,
): DayOpeningHours | null {
  if (!raw?.opensAt || !raw?.closesAt) {
    return null
  }
  const opens = parseWallClockTime(raw.opensAt)
  const closes = parseWallClockTime(raw.closesAt)
  if (!opens || !closes) {
    return null
  }
  if (closes.minutes <= opens.minutes) {
    return null
  }
  return {
    opensAt: opens.formatted,
    closesAt: closes.formatted,
    opensAtMinutes: opens.minutes,
    closesAtMinutes: closes.minutes,
  }
}

/**
 * Returns the day-of-week index (`0 = Monday ... 6 = Sunday`) and minutes since midnight
 * in `Europe/Amsterdam` local time (CET/CEST DST-aware).
 */
export function getAmsterdamWallClock(now: Date): {
  dayIndex: number
  minutesSinceMidnight: number
} {
  const parts = amsterdamDateFormatter.formatToParts(now)
  const weekday = parts.find((part) => part.type === 'weekday')?.value ?? 'Mon'
  const hourStr = parts.find((part) => part.type === 'hour')?.value ?? '00'
  const minuteStr = parts.find((part) => part.type === 'minute')?.value ?? '00'

  const dayIndex = WEEKDAY_TO_INDEX[weekday] ?? 0
  const hour = Number(hourStr) % 24
  const minute = Number(minuteStr)

  return {
    dayIndex,
    minutesSinceMidnight: hour * 60 + minute,
  }
}

/**
 * Computes whether a store is currently open and, if closed, when it next opens.
 * Evaluates against `Europe/Amsterdam` wall-clock time so results are consistent
 * regardless of server or browser timezone.
 */
export function computeOpeningStatus(
  openingHours: WeeklyOpeningHours,
  now: Date = new Date(),
): OpeningStatus {
  const { dayIndex, minutesSinceMidnight } = getAmsterdamWallClock(now)
  const todayDay = DAYS_OF_WEEK[dayIndex] ?? 'MONDAY'
  const todayKey = DAY_KEYS[dayIndex] ?? 'monday'
  const todayHours = openingHours[todayKey]

  const hasOpeningHours = DAY_KEYS.some((key) => openingHours[key] !== null)

  if (!hasOpeningHours) {
    return {
      isOpen: false,
      hasOpeningHours: false,
      todayDay,
      closesAt: null,
      nextOpening: null,
    }
  }

  // Open right now if current time falls within [opensAt, closesAt)
  if (
    todayHours &&
    minutesSinceMidnight >= todayHours.opensAtMinutes &&
    minutesSinceMidnight < todayHours.closesAtMinutes
  ) {
    return {
      isOpen: true,
      hasOpeningHours: true,
      todayDay,
      closesAt: todayHours.closesAt,
      nextOpening: null,
    }
  }

  // Closed right now, but still opening later today
  if (todayHours && minutesSinceMidnight < todayHours.opensAtMinutes) {
    return {
      isOpen: false,
      hasOpeningHours: true,
      todayDay,
      closesAt: null,
      nextOpening: {
        relation: 'TODAY',
        dayOfWeek: todayDay,
        opensAt: todayHours.opensAt,
        daysAhead: 0,
      },
    }
  }

  // Search up to 7 days ahead (bounded loop prevents infinite loop on sparse schedules)
  for (let offset = 1; offset <= 7; offset += 1) {
    const targetIndex = (dayIndex + offset) % 7
    const targetKey = DAY_KEYS[targetIndex] ?? 'monday'
    const targetDay = DAYS_OF_WEEK[targetIndex] ?? 'MONDAY'
    const targetHours = openingHours[targetKey]

    if (targetHours) {
      return {
        isOpen: false,
        hasOpeningHours: true,
        todayDay,
        closesAt: null,
        nextOpening: {
          relation: offset === 1 ? 'TOMORROW' : 'UPCOMING_DAY',
          dayOfWeek: targetDay,
          opensAt: targetHours.opensAt,
          daysAhead: offset,
        },
      }
    }
  }

  return {
    isOpen: false,
    hasOpeningHours: false,
    todayDay,
    closesAt: null,
    nextOpening: null,
  }
}

/**
 * Safely parses an optional ISO timestamp argument (used for deterministic testing).
 */
export function resolveEvaluationDate(at?: string | null): Date {
  if (!at) return new Date()
  const parsed = new Date(at)
  if (Number.isNaN(parsed.getTime())) {
    return new Date()
  }
  return parsed
}
