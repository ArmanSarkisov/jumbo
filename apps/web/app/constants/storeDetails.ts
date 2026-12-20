import {
  Car,
  Flower2,
  Package,
  ScanLine,
  Truck,
  Wifi,
  Wine,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { DayOfWeek } from '~/graphql/generated/graphql'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

export type OpeningHoursDayKey = Exclude<keyof StoreCardItem['openingHours'], '__typename'>

export const ORDERED_DAYS: ReadonlyArray<{
  key: OpeningHoursDayKey
  enumValue: DayOfWeek
}> = [
  { key: 'monday', enumValue: 'MONDAY' },
  { key: 'tuesday', enumValue: 'TUESDAY' },
  { key: 'wednesday', enumValue: 'WEDNESDAY' },
  { key: 'thursday', enumValue: 'THURSDAY' },
  { key: 'friday', enumValue: 'FRIDAY' },
  { key: 'saturday', enumValue: 'SATURDAY' },
  { key: 'sunday', enumValue: 'SUNDAY' },
] as const

export const FACILITY_KEYS = [
  'selfScan',
  'selfCheckout',
  'wifi',
  'flowers',
  'liquorService',
  'pharmacy',
  'postOffice',
  'photoService',
  'dryCleaning',
  'kitchen',
  'cookingStudio',
] as const

export type FacilityFlagKey = (typeof FACILITY_KEYS)[number]

export interface StoreHighlightConfig {
  key: string
  labelKey: string
  icon: Component
  isEnabled: (store: StoreCardItem) => boolean
}

export const MAX_VISIBLE_STORE_HIGHLIGHTS = 4

export const STORE_CARD_HIGHLIGHTS: readonly StoreHighlightConfig[] = [
  {
    key: 'parking',
    labelKey: 'parkingTypes.FREE',
    icon: Car,
    isEnabled: (store) => store.facilities.parking === 'FREE',
  },
  {
    key: 'homeDelivery',
    labelKey: 'filters.homeDelivery',
    icon: Truck,
    isEnabled: (store) => store.commerce.homeDelivery.available,
  },
  {
    key: 'collection',
    labelKey: 'filters.collection',
    icon: Package,
    isEnabled: (store) => store.commerce.collection.available,
  },
  {
    key: 'selfScan',
    labelKey: 'facilities.selfScan',
    icon: ScanLine,
    isEnabled: (store) => store.facilities.selfScan,
  },
  {
    key: 'wifi',
    labelKey: 'facilities.wifi',
    icon: Wifi,
    isEnabled: (store) => store.facilities.wifi,
  },
  {
    key: 'flowers',
    labelKey: 'facilities.flowers',
    icon: Flower2,
    isEnabled: (store) => store.facilities.flowers,
  },
  {
    key: 'liquorService',
    labelKey: 'facilities.liquorService',
    icon: Wine,
    isEnabled: (store) => store.facilities.liquorService,
  },
] as const
