import { calculateOpeningStatus, type WeeklyOpeningHoursInput } from '@jumbo/opening-hours'
import type { GetStoreMapPinsQuery, GetStoresQuery } from '~/graphql/generated/graphql'

export type StoreCardItem = GetStoresQuery['stores']['items'][number]
export type StoreMapPinItem = GetStoreMapPinsQuery['storeMapPins'][number]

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

export function applyLiveStatusToMapPins(params: {
  pins: readonly StoreMapPinItem[]
  nowMs: number
  openNowOnly: boolean
  getHoursByStoreId: (storeId: string) => WeeklyOpeningHoursInput | null
}): StoreMapPinItem[] {
  const { pins, nowMs, openNowOnly, getHoursByStoreId } = params
  const updated: StoreMapPinItem[] = []

  for (const pin of pins) {
    const hours = getHoursByStoreId(pin.storeId)

    if (!hours) {
      if (!openNowOnly || pin.isOpen) {
        updated.push(pin)
      }
      continue
    }

    const liveStatus = calculateOpeningStatus(hours, nowMs)
    if (openNowOnly && !liveStatus.isOpen) {
      continue
    }

    updated.push({
      ...pin,
      isOpen: liveStatus.isOpen,
      hasOpeningHours: liveStatus.hasOpeningHours,
      closesAt: liveStatus.closesAt,
      closesAtInstant: liveStatus.closesAtInstant,
      nextOpening: liveStatus.nextOpening
        ? {
            relation: liveStatus.nextOpening.relation,
            dayOfWeek: liveStatus.nextOpening.dayOfWeek,
            opensAt: liveStatus.nextOpening.opensAt,
            daysAhead: liveStatus.nextOpening.daysAhead,
            instant: liveStatus.nextOpening.instant,
          }
        : null,
    })
  }

  return updated
}
