import {
  DEFAULT_STORE_TIMEZONE,
  calculateOpeningStatus,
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

export function getAmsterdamDateKey(timestampMs: number): string {
  return amsterdamDateFormatter.format(timestampMs)
}

export function applyLiveStatusToStore(
  store: StoreCardItem,
  nowMs: number,
): StoreCardItem {
  const computedStatus = calculateOpeningStatus(store.openingHours, nowMs)
  return {
    ...store,
    openingStatus: {
      isOpen: computedStatus.isOpen,
      hasOpeningHours: computedStatus.hasOpeningHours,
      todayDay: computedStatus.todayDay,
      closesAt: computedStatus.closesAt,
      closesAtInstant: computedStatus.closesAtInstant,
      nextOpening: computedStatus.nextOpening
        ? {
            relation: computedStatus.nextOpening.relation,
            dayOfWeek: computedStatus.nextOpening.dayOfWeek,
            opensAt: computedStatus.nextOpening.opensAt,
            daysAhead: computedStatus.nextOpening.daysAhead,
            instant: computedStatus.nextOpening.instant,
          }
        : null,
    },
  }
}

/**
 * Fast-path check that skips expensive `Intl` opening-hours evaluation when a pin's
 * next known transition instant hasn't been reached and the Amsterdam calendar day is unchanged.
 */
export function needsPinRecalculation(
  pin: StoreMapPinItem,
  nowMs: number,
  isSameAmsterdamDay: boolean,
): boolean {
  if (!pin.hasOpeningHours) return false
  if (!isSameAmsterdamDay) return true

  if (pin.isOpen) {
    const closesMs = pin.closesAtInstant ? Date.parse(pin.closesAtInstant) : Number.NaN
    return !Number.isFinite(closesMs) || nowMs >= closesMs
  }

  const opensMs = pin.nextOpening?.instant ? Date.parse(pin.nextOpening.instant) : Number.NaN
  return !Number.isFinite(opensMs) || nowMs >= opensMs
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
  getHoursByStoreId: (storeId: string) => WeeklyOpeningHoursInput | null
}): ApplyLiveMapPinsResult {
  const { pins, nowMs, openNowOnly, previousAmsterdamDayKey = null, getHoursByStoreId } = params
  const amsterdamDayKey = getAmsterdamDateKey(nowMs)
  const isSameAmsterdamDay = previousAmsterdamDayKey === amsterdamDayKey

  const updated: StoreMapPinItem[] = []
  let recalculatedCount = 0
  let changed = false

  for (const pin of pins) {
    if (!needsPinRecalculation(pin, nowMs, isSameAmsterdamDay)) {
      if (!openNowOnly || pin.isOpen) {
        updated.push(pin)
      } else {
        changed = true
      }
      continue
    }

    const hours = getHoursByStoreId(pin.storeId)
    if (!hours) {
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

    const nextOpening = liveStatus.nextOpening
      ? {
          relation: liveStatus.nextOpening.relation,
          dayOfWeek: liveStatus.nextOpening.dayOfWeek,
          opensAt: liveStatus.nextOpening.opensAt,
          daysAhead: liveStatus.nextOpening.daysAhead,
          instant: liveStatus.nextOpening.instant,
        }
      : null

    const statusUnchanged =
      pin.isOpen === liveStatus.isOpen &&
      pin.hasOpeningHours === liveStatus.hasOpeningHours &&
      pin.closesAt === liveStatus.closesAt &&
      pin.closesAtInstant === liveStatus.closesAtInstant &&
      pin.nextOpening?.relation === nextOpening?.relation &&
      pin.nextOpening?.opensAt === nextOpening?.opensAt &&
      pin.nextOpening?.dayOfWeek === nextOpening?.dayOfWeek &&
      pin.nextOpening?.instant === nextOpening?.instant

    if (statusUnchanged) {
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

  return {
    pins: changed || updated.length !== pins.length ? updated : (pins as StoreMapPinItem[]),
    amsterdamDayKey,
    recalculatedCount,
    changed: changed || updated.length !== pins.length,
  }
}
