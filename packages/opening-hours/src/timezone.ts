import { DEFAULT_STORE_TIMEZONE, type CalendarDate, type ZonedWallClock } from './types.js'

const WEEKDAY_TO_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function getZonedFormatter(zone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    formatterCache.set(zone, formatter)
  }
  return formatter
}

/**
 * Reads the calendar date and wall-clock time of `utcMs` in the given IANA timezone.
 */
export function getZonedWallClock(
  utcMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): ZonedWallClock {
  const parts = Object.fromEntries(
    getZonedFormatter(zone)
      .formatToParts(new Date(utcMs))
      .map((part) => [part.type, part.value]),
  )

  return {
    year: Number(parts.year ?? 1970),
    month: Number(parts.month ?? 1),
    day: Number(parts.day ?? 1),
    weekdayIndex: WEEKDAY_TO_INDEX[parts.weekday ?? 'Mon'] ?? 0,
    hour: Number(parts.hour ?? 0) % 24,
    minute: Number(parts.minute ?? 0),
  }
}

export function addCalendarDays(date: CalendarDate, deltaDays: number): CalendarDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + deltaDays))
  const jsDay = shifted.getUTCDay() // 0 = Sun ... 6 = Sat
  const weekdayIndex = (jsDay + 6) % 7 // 0 = Mon ... 6 = Sun
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekdayIndex,
  }
}

/**
 * Returns the timezone UTC offset (in milliseconds) at a given UTC epoch instant.
 * Positive for zones east of UTC (e.g., +3_600_000 for CET, +7_200_000 for CEST).
 */
function getZoneOffsetMs(utcMs: number, zone: string): number {
  const flooredMinuteMs = Math.floor(utcMs / 60_000) * 60_000
  const zoned = getZonedWallClock(flooredMinuteMs, zone)
  const asUtcMs = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute)
  return asUtcMs - flooredMinuteMs
}

function matchesWallClock(
  utcMs: number,
  target: { year: number; month: number; day: number; hour: number; minute: number },
  zone: string,
): boolean {
  const actual = getZonedWallClock(utcMs, zone)
  return (
    actual.year === target.year &&
    actual.month === target.month &&
    actual.day === target.day &&
    actual.hour === target.hour &&
    actual.minute === target.minute
  )
}

/**
 * Converts a local calendar date + wall-clock time in `zone` into an absolute UTC epoch instant.
 *
 * DST Policy (documented for Europe/Amsterdam and all IANA zones):
 * - Ambiguous wall-clock time during fall-back (occurs twice, e.g. 02:30 CEST & 02:30 CET):
 *   selects the earlier (first) occurrence (`Math.min`) for deterministic store boundaries.
 * - Nonexistent wall-clock time during spring-forward gap (e.g. 02:30 when clocks jump 02:00 -> 03:00):
 *   advances to the first valid instant immediately after the gap (03:00 CEST).
 */
export function zonedWallClockToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): number {
  const target = { year, month, day, hour, minute }
  const guessUtc = Date.UTC(year, month - 1, day, hour, minute)

  // ±24h around guessUtc brackets every IANA timezone (-12..+14) and any DST transition
  const dayMs = 24 * 3_600_000
  const offsetBefore = getZoneOffsetMs(guessUtc - dayMs, zone)
  const offsetAfter = getZoneOffsetMs(guessUtc + dayMs, zone)

  const candidateA = guessUtc - offsetBefore
  const candidateB = guessUtc - offsetAfter

  const matchesA = matchesWallClock(candidateA, target, zone)
  const matchesB = candidateB !== candidateA && matchesWallClock(candidateB, target, zone)

  if (matchesA && matchesB) {
    return Math.min(candidateA, candidateB)
  }
  if (matchesA) return candidateA
  if (matchesB) return candidateB

  // Nonexistent spring-forward gap: binary-search the exact transition minute
  let lo = Math.min(candidateA, candidateB) - 3_600_000
  let hi = Math.max(candidateA, candidateB) + 3_600_000
  const startOffset = getZoneOffsetMs(lo, zone)

  while (hi - lo > 60_000) {
    const mid = Math.floor((lo + hi) / 2 / 60_000) * 60_000
    if (getZoneOffsetMs(mid, zone) === startOffset) {
      lo = mid
    } else {
      hi = mid
    }
  }

  return hi
}
