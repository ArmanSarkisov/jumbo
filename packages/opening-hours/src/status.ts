import { normalizeWeeklyOpeningHours } from './parse.js'
import { addCalendarDays, getZonedWallClock, zonedWallClockToUtcMs } from './timezone.js'
import {
  DAY_KEYS,
  DAYS_OF_WEEK,
  DEFAULT_STORE_TIMEZONE,
  type CalendarDate,
  type DayOfWeek,
  type OpeningRelation,
  type OpeningStatus,
  type OpeningStatusEvaluator,
  type StoreScheduleEntry,
  type WeeklyOpeningHours,
  type WeeklyOpeningHoursInput,
} from './types.js'

interface ResolvedInterval {
  opensAtMs: number
  closesAtMs: number
  opensAt: string
  closesAt: string
  dayOfWeek: DayOfWeek
  daysAhead: number
}

function closedWithoutHours(todayDay: DayOfWeek): OpeningStatus {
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

function isNormalizedWeeklyHours(
  hours: WeeklyOpeningHours | WeeklyOpeningHoursInput,
): hours is WeeklyOpeningHours {
  for (const key of DAY_KEYS) {
    const entry = hours[key]
    if (entry === null) continue
    if (
      !entry ||
      !('opensAtMinutes' in entry) ||
      typeof entry.opensAtMinutes !== 'number' ||
      typeof entry.closesAtMinutes !== 'number' ||
      entry.opensAtMinutes === entry.closesAtMinutes
    ) {
      return false
    }
  }
  return true
}

function ensureNormalizedWeeklyHours(
  hours: WeeklyOpeningHours | WeeklyOpeningHoursInput,
): WeeklyOpeningHours {
  return isNormalizedWeeklyHours(hours) ? hours : normalizeWeeklyOpeningHours(hours)
}

/**
 * Creates a tick-scoped evaluator bound to a single instant `nowMs` and IANA `zone`.
 * Memoizes calendar dates and `(dayOffset, wallClockMinute)` UTC conversions across
 * all stores evaluated at the same instant so 806+ stores resolve in < 1–2 ms with
 * zero shared global mutable state across requests.
 */
export function createOpeningStatusEvaluator(
  nowMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): OpeningStatusEvaluator {
  const wallClock = getZonedWallClock(nowMs, zone)
  const todayDate: CalendarDate = {
    year: wallClock.year,
    month: wallClock.month,
    day: wallClock.day,
    weekdayIndex: wallClock.weekdayIndex,
  }
  const todayDay = DAYS_OF_WEEK[todayDate.weekdayIndex] ?? 'MONDAY'

  const dateByOffset = new Map<number, CalendarDate>([[0, todayDate]])
  const instantCache = new Map<number, number>()

  function getDateForOffset(dayOffset: number): CalendarDate {
    let date = dateByOffset.get(dayOffset)
    if (!date) {
      date = addCalendarDays(todayDate, dayOffset)
      dateByOffset.set(dayOffset, date)
    }
    return date
  }

  function resolveInstant(dayOffset: number, minutesOfDay: number): number {
    // dayOffset spans -1..8 (including overnight close on offset +7 -> +8)
    const cacheKey = (dayOffset + 1) * 1440 + minutesOfDay
    const cached = instantCache.get(cacheKey)
    if (cached !== undefined) return cached

    const date = getDateForOffset(dayOffset)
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

  function buildIntervalForOffset(
    normalized: WeeklyOpeningHours,
    dayOffset: number,
  ): ResolvedInterval | null {
    const startDate = getDateForOffset(dayOffset)
    const dayKey = DAY_KEYS[startDate.weekdayIndex] ?? 'monday'
    const hours = normalized[dayKey]
    if (!hours) return null
    if (dayOffset === -1 && !hours.isOvernight) return null

    const opensAtMs = resolveInstant(dayOffset, hours.opensAtMinutes)
    const closesAtMs = resolveInstant(
      hours.isOvernight ? dayOffset + 1 : dayOffset,
      hours.closesAtMinutes,
    )

    if (closesAtMs <= opensAtMs) return null

    return {
      opensAtMs,
      closesAtMs,
      opensAt: hours.opensAt,
      closesAt: hours.closesAt,
      dayOfWeek: DAYS_OF_WEEK[startDate.weekdayIndex] ?? 'MONDAY',
      daysAhead: dayOffset,
    }
  }

  function findActiveInterval(normalized: WeeklyOpeningHours): ResolvedInterval | null {
    // Check yesterday's overnight spillover first, then today's interval
    for (const offset of [-1, 0]) {
      const interval = buildIntervalForOffset(normalized, offset)
      if (interval && nowMs >= interval.opensAtMs && nowMs < interval.closesAtMs) {
        return interval
      }
    }
    return null
  }

  function isOpen(hours: WeeklyOpeningHours | WeeklyOpeningHoursInput): boolean {
    const normalized = ensureNormalizedWeeklyHours(hours)
    return findActiveInterval(normalized) !== null
  }

  function evaluate(hours: WeeklyOpeningHours | WeeklyOpeningHoursInput): OpeningStatus {
    const normalized = ensureNormalizedWeeklyHours(hours)

    const hasOpeningHours = DAY_KEYS.some((key) => normalized[key] !== null)
    if (!hasOpeningHours) {
      return closedWithoutHours(todayDay)
    }

    const active = findActiveInterval(normalized)
    if (active) {
      return {
        isOpen: true,
        hasOpeningHours: true,
        todayDay,
        closesAt: active.closesAt,
        closesAtInstantMs: active.closesAtMs,
        closesAtInstant: new Date(active.closesAtMs).toISOString(),
        nextOpening: null,
      }
    }

    // Closed right now: find earliest upcoming opening across today..+7 days
    for (let offset = 0; offset <= 7; offset += 1) {
      const interval = buildIntervalForOffset(normalized, offset)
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

    return closedWithoutHours(todayDay)
  }

  return { evaluate, isOpen }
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
  return createOpeningStatusEvaluator(nowMs, zone).evaluate(hours)
}

/**
 * Convenience predicate using the exact same interval logic as `calculateOpeningStatus`.
 */
export function isOpenAt(
  hours: WeeklyOpeningHours | WeeklyOpeningHoursInput,
  nowMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): boolean {
  return createOpeningStatusEvaluator(nowMs, zone).isOpen(hours)
}

/**
 * Evaluates all store schedules at a single instant `nowMs` in `zone`, returning the exact
 * Set of open store IDs. Shares the exact same tick-scoped evaluator and `[opensAt, closesAt)`
 * DST rules as `calculateOpeningStatus`.
 */
export function computeOpenStoreIds(
  entries: readonly StoreScheduleEntry[],
  nowMs: number,
  zone: string = DEFAULT_STORE_TIMEZONE,
): Set<string> {
  const openIds = new Set<string>()
  if (entries.length === 0) return openIds

  const evaluator = createOpeningStatusEvaluator(nowMs, zone)
  for (const entry of entries) {
    if (evaluator.isOpen(entry.openingHours)) {
      openIds.add(entry.storeId)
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
