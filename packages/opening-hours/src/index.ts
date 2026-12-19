export const DEFAULT_STORE_TIMEZONE = 'Europe/Amsterdam'

export const DAYS_OF_WEEK = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number]

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export const DAY_KEYS: readonly DayKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export type OpeningRelation = 'TODAY' | 'TOMORROW' | 'UPCOMING_DAY'

export interface RawDayOpeningHours {
  opensAt?: string | null
  closesAt?: string | null
}

export interface DayOpeningHours {
  opensAt: string
  closesAt: string
  opensAtMinutes: number
  closesAtMinutes: number
  /** True when closesAtMinutes < opensAtMinutes (crosses midnight into the next calendar day) */
  isOvernight: boolean
}

export type WeeklyOpeningHours = Record<DayKey, DayOpeningHours | null>

export type WeeklyOpeningHoursInput = Partial<
  Record<DayKey, DayOpeningHours | RawDayOpeningHours | null | undefined>
>

export interface NextOpening {
  relation: OpeningRelation
  dayOfWeek: DayOfWeek
  opensAt: string
  daysAhead: number
  /** Absolute UTC epoch milliseconds for the next opening instant */
  instantMs: number
  /** ISO-8601 UTC timestamp for the next opening instant */
  instant: string
}

export interface OpeningStatus {
  isOpen: boolean
  hasOpeningHours: boolean
  todayDay: DayOfWeek
  closesAt: string | null
  /** Absolute UTC epoch milliseconds for the closing instant when currently open */
  closesAtInstantMs: number | null
  /** ISO-8601 UTC timestamp for the closing instant when currently open */
  closesAtInstant: string | null
  nextOpening: NextOpening | null
}

interface CalendarDate {
  year: number
  month: number
  day: number
  weekdayIndex: number // 0 = Monday ... 6 = Sunday
}

interface ZonedWallClock extends CalendarDate {
  hour: number
  minute: number
}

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
  if (!opens || !closes) {
    return null
  }
  if (opens.minutes === closes.minutes) {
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
 * Reads the calendar date and wall-clock time of `utcMs` in the given IANA timezone.
 */
export function getZonedWallClock(
  utcMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): ZonedWallClock {
  const parts = getZonedFormatter(zone).formatToParts(new Date(utcMs))
  let year = 1970
  let month = 1
  let day = 1
  let hour = 0
  let minute = 0
  let weekday = 'Mon'

  for (const part of parts) {
    switch (part.type) {
      case 'year':
        year = Number(part.value)
        break
      case 'month':
        month = Number(part.value)
        break
      case 'day':
        day = Number(part.value)
        break
      case 'hour':
        hour = Number(part.value) % 24
        break
      case 'minute':
        minute = Number(part.value)
        break
      case 'weekday':
        weekday = part.value
        break
    }
  }

  return {
    year,
    month,
    day,
    weekdayIndex: WEEKDAY_TO_INDEX[weekday] ?? 0,
    hour,
    minute,
  }
}

function addCalendarDays(date: CalendarDate, deltaDays: number): CalendarDate {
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

  const threeHoursMs = 3 * 3_600_000
  const offsetBefore = getZoneOffsetMs(guessUtc - threeHoursMs, zone)
  const offsetAfter = getZoneOffsetMs(guessUtc + threeHoursMs, zone)

  const candidateA = guessUtc - offsetBefore
  const candidateB = guessUtc - offsetAfter

  const matchesA = matchesWallClock(candidateA, target, zone)
  const matchesB = candidateB !== candidateA && matchesWallClock(candidateB, target, zone)

  if (matchesA && matchesB) {
    // Ambiguous fall-back time: pick the earlier (first) occurrence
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

interface ResolvedInterval {
  opensAtMs: number
  closesAtMs: number
  opensAt: string
  closesAt: string
  dayOfWeek: DayOfWeek
  daysAhead: number
}

function buildIntervalForOffset(
  normalized: WeeklyOpeningHours,
  todayDate: CalendarDate,
  dayOffset: number,
  zone: string,
): ResolvedInterval | null {
  const startDate = addCalendarDays(todayDate, dayOffset)
  const dayKey = DAY_KEYS[startDate.weekdayIndex] ?? 'monday'
  const dayOfWeek = DAYS_OF_WEEK[startDate.weekdayIndex] ?? 'MONDAY'
  const hours = normalized[dayKey]
  if (!hours) return null

  const openHour = Math.floor(hours.opensAtMinutes / 60)
  const openMinute = hours.opensAtMinutes % 60
  const closeHour = Math.floor(hours.closesAtMinutes / 60)
  const closeMinute = hours.closesAtMinutes % 60

  const opensAtMs = zonedWallClockToUtcMs(
    startDate.year,
    startDate.month,
    startDate.day,
    openHour,
    openMinute,
    zone,
  )

  const endDate = hours.isOvernight ? addCalendarDays(startDate, 1) : startDate
  const closesAtMs = zonedWallClockToUtcMs(
    endDate.year,
    endDate.month,
    endDate.day,
    closeHour,
    closeMinute,
    zone,
  )

  if (closesAtMs <= opensAtMs) {
    return null
  }

  return {
    opensAtMs,
    closesAtMs,
    opensAt: hours.opensAt,
    closesAt: hours.closesAt,
    dayOfWeek,
    daysAhead: dayOffset,
  }
}

/**
 * Pure opening-status calculation shared between the GraphQL subgraph and Nuxt client.
 * Uses half-open intervals `[opensAt, closesAt)`, includes yesterday's overnight hours,
 * handles DST transitions deterministically, and returns absolute UTC instants.
 */
export function calculateOpeningStatus(
  hours: WeeklyOpeningHours | WeeklyOpeningHoursInput,
  nowMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): OpeningStatus {
  const normalized = normalizeWeeklyOpeningHours(hours)
  const wallClock = getZonedWallClock(nowMs, zone)
  const todayDate: CalendarDate = {
    year: wallClock.year,
    month: wallClock.month,
    day: wallClock.day,
    weekdayIndex: wallClock.weekdayIndex,
  }
  const todayDay = DAYS_OF_WEEK[todayDate.weekdayIndex] ?? 'MONDAY'

  const hasOpeningHours = DAY_KEYS.some((key) => normalized[key] !== null)
  if (!hasOpeningHours) {
    return {
      isOpen: false,
      hasOpeningHours: false,
      todayDay,
      closesAt: null,
      closesAtInstantMs: null,
      closesAtInstant: null,
      nextOpening: null,
    }
  }

  // Check previous day's overnight interval first, then today's interval
  for (const offset of [-1, 0]) {
    const interval = buildIntervalForOffset(normalized, todayDate, offset, zone)
    if (interval && nowMs >= interval.opensAtMs && nowMs < interval.closesAtMs) {
      return {
        isOpen: true,
        hasOpeningHours: true,
        todayDay,
        closesAt: interval.closesAt,
        closesAtInstantMs: interval.closesAtMs,
        closesAtInstant: new Date(interval.closesAtMs).toISOString(),
        nextOpening: null,
      }
    }
  }

  // Closed right now: find earliest upcoming opening across today..+7 days
  for (let offset = 0; offset <= 7; offset += 1) {
    const interval = buildIntervalForOffset(normalized, todayDate, offset, zone)
    if (interval && interval.opensAtMs > nowMs) {
      const relation: OpeningRelation =
        interval.daysAhead === 0
          ? 'TODAY'
          : interval.daysAhead === 1
            ? 'TOMORROW'
            : 'UPCOMING_DAY'

      return {
        isOpen: false,
        hasOpeningHours: true,
        todayDay,
        closesAt: null,
        closesAtInstantMs: null,
        closesAtInstant: null,
        nextOpening: {
          relation,
          dayOfWeek: interval.dayOfWeek,
          opensAt: interval.opensAt,
          daysAhead: interval.daysAhead,
          instantMs: interval.opensAtMs,
          instant: new Date(interval.opensAtMs).toISOString(),
        },
      }
    }
  }

  return {
    isOpen: false,
    hasOpeningHours: false,
    todayDay,
    closesAt: null,
    closesAtInstantMs: null,
    closesAtInstant: null,
    nextOpening: null,
  }
}

/**
 * Convenience predicate using the exact same interval logic as `calculateOpeningStatus`.
 */
export function isOpenAt(
  hours: WeeklyOpeningHours | WeeklyOpeningHoursInput,
  nowMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): boolean {
  return calculateOpeningStatus(hours, nowMs, zone).isOpen
}

export interface StoreScheduleEntry {
  storeId: string
  openingHours: WeeklyOpeningHours
}

/**
 * Evaluates all store schedules at a single instant `nowMs` in `zone`, returning the exact
 * Set of open store IDs. Uses the exact same `[opensAt, closesAt)` and DST rules as
 * `calculateOpeningStatus`, memoizing repeated `(dayOffset, wallClockMinute)` UTC conversions
 * within the tick so 806+ stores evaluate in < 1 ms.
 */
export function computeOpenStoreIds(
  entries: readonly StoreScheduleEntry[],
  nowMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): Set<string> {
  const openIds = new Set<string>()
  if (entries.length === 0) return openIds

  const wallClock = getZonedWallClock(nowMs, zone)
  const todayDate: CalendarDate = {
    year: wallClock.year,
    month: wallClock.month,
    day: wallClock.day,
    weekdayIndex: wallClock.weekdayIndex,
  }
  const yesterdayDate = addCalendarDays(todayDate, -1)
  const tomorrowDate = addCalendarDays(todayDate, 1)

  const yesterdayKey = DAY_KEYS[yesterdayDate.weekdayIndex] ?? 'sunday'
  const todayKey = DAY_KEYS[todayDate.weekdayIndex] ?? 'monday'

  // Memoize zonedWallClockToUtcMs within this tick: daySlot 0 = yesterday, 1 = today, 2 = tomorrow
  const dates: readonly [CalendarDate, CalendarDate, CalendarDate] = [
    yesterdayDate,
    todayDate,
    tomorrowDate,
  ]
  const instantCache = new Map<number, number>()

  function resolveInstant(daySlot: 0 | 1 | 2, minutesOfDay: number): number {
    const cacheKey = daySlot * 1440 + minutesOfDay
    const cached = instantCache.get(cacheKey)
    if (cached !== undefined) return cached

    const date = dates[daySlot]
    const utcMs = zonedWallClockToUtcMs(
      date.year,
      date.month,
      date.day,
      Math.floor(minutesOfDay / 60),
      minutesOfDay % 60,
      zone,
    )
    instantCache.set(cacheKey, utcMs)
    return utcMs
  }

  for (const entry of entries) {
    // 1. Check yesterday's overnight interval spilling past midnight
    const prev = entry.openingHours[yesterdayKey]
    if (prev && prev.isOvernight) {
      const openMs = resolveInstant(0, prev.opensAtMinutes)
      const closeMs = resolveInstant(1, prev.closesAtMinutes)
      if (closeMs > openMs && nowMs >= openMs && nowMs < closeMs) {
        openIds.add(entry.storeId)
        continue
      }
    }

    // 2. Check today's interval (same-day or overnight)
    const curr = entry.openingHours[todayKey]
    if (curr) {
      const openMs = resolveInstant(1, curr.opensAtMinutes)
      const closeMs = resolveInstant(curr.isOvernight ? 2 : 1, curr.closesAtMinutes)
      if (closeMs > openMs && nowMs >= openMs && nowMs < closeMs) {
        openIds.add(entry.storeId)
      }
    }
  }

  return openIds
}

/**
 * Returns true if two store-ID sets contain the exact same members.
 */
export function areStoreIdSetsEqual(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): boolean {
  if (a.size !== b.size) return false
  for (const id of a) {
    if (!b.has(id)) return false
  }
  return true
}

/**
 * Safely parses an optional ISO timestamp override (`?at=<ISO>`), returning `null` if invalid.
 */
export function parseAtOverrideMs(at?: string | null): number | null {
  if (!at || !at.trim()) return null
  const parsed = Date.parse(at.trim())
  return Number.isFinite(parsed) ? parsed : null
}
