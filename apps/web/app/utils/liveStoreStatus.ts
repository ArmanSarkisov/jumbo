import {
  DEFAULT_STORE_TIMEZONE,
  calculateOpeningStatus,
  type OpeningStatus,
  type WeeklyOpeningHoursInput,
} from '@jumbo/opening-hours'
import type { GetStoreMapPinsQuery, GetStoresQuery } from '~/graphql/generated/graphql'

export type StoreCardItem = GetStoresQuery['stores']['items'][number]
export type StoreMapPinItem = GetStoreMapPinsQuery['storeMapPins'][number]

const amsterdamDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DEFAULT_STORE_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function toGraphqlNextOpening(
  nextOpening: OpeningStatus['nextOpening'],
): StoreMapPinItem['nextOpening'] {
  if (!nextOpening) return null
  return {
    relation: nextOpening.relation,
    dayOfWeek: nextOpening.dayOfWeek,
    opensAt: nextOpening.opensAt,
    daysAhead: nextOpening.daysAhead,
    instant: nextOpening.instant,
  }
}

function isPinStatusUnchanged(
  pin: StoreMapPinItem,
  liveStatus: OpeningStatus,
  nextOpening: StoreMapPinItem['nextOpening'],
): boolean {
  return (
    pin.isOpen === liveStatus.isOpen &&
    pin.hasOpeningHours === liveStatus.hasOpeningHours &&
    pin.closesAt === liveStatus.closesAt &&
    pin.closesAtInstant === liveStatus.closesAtInstant &&
    pin.nextOpening?.relation === nextOpening?.relation &&
    pin.nextOpening?.opensAt === nextOpening?.opensAt &&
    pin.nextOpening?.dayOfWeek === nextOpening?.dayOfWeek &&
    pin.nextOpening?.daysAhead === nextOpening?.daysAhead &&
    pin.nextOpening?.instant === nextOpening?.instant
  )
}

export function getAmsterdamDateKey(timestampMs: number): string {
  return amsterdamDateFormatter.format(timestampMs)
}

export function applyLiveStatusToStore(
  store: StoreCardItem,
  nowMs: number,
  hoursOverride?: WeeklyOpeningHoursInput | null,
): StoreCardItem {
  const computedStatus = calculateOpeningStatus(hoursOverride ?? store.openingHours, nowMs)
  return {
    ...store,
    openingStatus: {
      isOpen: computedStatus.isOpen,
      hasOpeningHours: computedStatus.hasOpeningHours,
      todayDay: computedStatus.todayDay,
      closesAt: computedStatus.closesAt,
      closesAtInstant: computedStatus.closesAtInstant,
      nextOpening: toGraphqlNextOpening(computedStatus.nextOpening),
    },
  }
}

export function needsPinRecalculation(
  pin: StoreMapPinItem,
  nowMs: number,
  isSameAmsterdamDay: boolean,
): boolean {
  if (!pin.hasOpeningHours) return false
  if (!isSameAmsterdamDay) return true

  const transitionIso = pin.isOpen ? pin.closesAtInstant : pin.nextOpening?.instant
  const transitionMs = transitionIso ? Date.parse(transitionIso) : Number.NaN
  return !Number.isFinite(transitionMs) || nowMs >= transitionMs
}

export interface ApplyLiveMapPinsResult {
  pins: StoreMapPinItem[]
  amsterdamDayKey: string
  recalculatedCount: number
  changed: boolean
}

export function applyLiveStatusToMapPins(params: {
  pins: readonly StoreMapPinItem[]
  nowMs: number
  openNowOnly: boolean
  previousAmsterdamDayKey?: string | null
  indexUnavailable?: boolean
  getHoursByStoreId: (storeId: string) => WeeklyOpeningHoursInput | null
}): ApplyLiveMapPinsResult {
  const {
    pins,
    nowMs,
    openNowOnly,
    previousAmsterdamDayKey = null,
    indexUnavailable = false,
    getHoursByStoreId,
  } = params
  const amsterdamDayKey = getAmsterdamDateKey(nowMs)
  const isSameAmsterdamDay = previousAmsterdamDayKey === amsterdamDayKey

  const updated: StoreMapPinItem[] = []
  let recalculatedCount = 0
  let changed = false

  for (const pin of pins) {
    const needsRecalc = needsPinRecalculation(pin, nowMs, isSameAmsterdamDay)
    const hours = needsRecalc ? getHoursByStoreId(pin.storeId) : null

    if (!hours) {
      if (needsRecalc && indexUnavailable) {
        changed = true
        if (!openNowOnly) {
          updated.push({
            ...pin,
            isOpen: false,
            hasOpeningHours: false,
            closesAt: null,
            closesAtInstant: null,
            nextOpening: null,
          })
        }
        continue
      }

      if (!openNowOnly || pin.isOpen) {
        updated.push(pin)
      } else {
        changed = true
      }
      continue
    }

    recalculatedCount += 1
    const liveStatus = calculateOpeningStatus(hours, nowMs)
    if (openNowOnly && !liveStatus.isOpen) {
      changed = true
      continue
    }

    const nextOpening = toGraphqlNextOpening(liveStatus.nextOpening)
    if (isPinStatusUnchanged(pin, liveStatus, nextOpening)) {
      updated.push(pin)
    } else {
      changed = true
      updated.push({
        ...pin,
        isOpen: liveStatus.isOpen,
        hasOpeningHours: liveStatus.hasOpeningHours,
        closesAt: liveStatus.closesAt,
        closesAtInstant: liveStatus.closesAtInstant,
        nextOpening,
      })
    }
  }

  const hasChanged = changed || updated.length !== pins.length
  return {
    pins: hasChanged ? updated : (pins as StoreMapPinItem[]),
    amsterdamDayKey,
    recalculatedCount,
    changed: hasChanged,
  }
}

export interface LiveMapPinsCache {
  source: readonly StoreMapPinItem[]
  openNowOnly: boolean
  scheduleKey: string | number
  indexUnavailable: boolean
  amsterdamDayKey: string | null
  pins: StoreMapPinItem[]
}

export function deriveLiveMapPinsState(params: {
  rawPins: StoreMapPinItem[]
  isMounted: boolean
  nowMs: number
  openNowOnly: boolean
  scheduleKey?: string | number
  indexUnavailable?: boolean
  previous: LiveMapPinsCache | undefined
  getHoursByStoreId: (storeId: string) => WeeklyOpeningHoursInput | null
}): LiveMapPinsCache {
  const {
    rawPins,
    isMounted,
    nowMs,
    openNowOnly,
    scheduleKey = 0,
    indexUnavailable = false,
    previous,
    getHoursByStoreId,
  } = params

  if (!isMounted) {
    return {
      source: rawPins,
      openNowOnly,
      scheduleKey,
      indexUnavailable,
      amsterdamDayKey: null,
      pins: rawPins,
    }
  }

  const canReusePrevious =
    previous !== undefined &&
    previous.amsterdamDayKey !== null &&
    previous.source === rawPins &&
    previous.openNowOnly === openNowOnly &&
    previous.scheduleKey === scheduleKey &&
    previous.indexUnavailable === indexUnavailable

  const result = applyLiveStatusToMapPins({
    pins: canReusePrevious ? previous.pins : rawPins,
    nowMs,
    openNowOnly,
    previousAmsterdamDayKey: canReusePrevious ? previous.amsterdamDayKey : null,
    indexUnavailable,
    getHoursByStoreId,
  })

  if (canReusePrevious && !result.changed && result.amsterdamDayKey === previous.amsterdamDayKey) {
    return previous
  }

  return {
    source: rawPins,
    openNowOnly,
    scheduleKey,
    indexUnavailable,
    amsterdamDayKey: result.amsterdamDayKey,
    pins: result.pins,
  }
}
