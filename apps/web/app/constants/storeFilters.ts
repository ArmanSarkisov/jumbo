import {
  Car,
  Clock,
  Flower2,
  Package,
  ScanLine,
  Truck,
  Wifi,
  Wine,
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { LocationType } from '~/graphql/generated/graphql'

export const BOOLEAN_FILTER_KEYS = [
  'openNow',
  'freeParking',
  'homeDelivery',
  'collection',
  'selfScan',
  'wifi',
  'flowers',
  'liquorService',
] as const

export type BooleanFilterKey = (typeof BOOLEAN_FILTER_KEYS)[number]

export interface QuickFilterConfig {
  key: BooleanFilterKey
  labelKey: `filters.${BooleanFilterKey}`
  icon: Component
  showsOpenNowCount?: boolean
}

export const QUICK_FILTERS: readonly QuickFilterConfig[] = [
  { key: 'openNow', labelKey: 'filters.openNow', icon: Clock, showsOpenNowCount: true },
  { key: 'freeParking', labelKey: 'filters.freeParking', icon: Car },
  { key: 'homeDelivery', labelKey: 'filters.homeDelivery', icon: Truck },
  { key: 'collection', labelKey: 'filters.collection', icon: Package },
  { key: 'selfScan', labelKey: 'filters.selfScan', icon: ScanLine },
  { key: 'wifi', labelKey: 'filters.wifi', icon: Wifi },
  { key: 'flowers', labelKey: 'filters.flowers', icon: Flower2 },
  { key: 'liquorService', labelKey: 'filters.liquorService', icon: Wine },
] as const

export const VALID_LOCATION_TYPES = new Set<LocationType>([
  'SUPERMARKET',
  'SUPERMARKET_PICK_UP_POINT',
  'PICK_UP_POINT',
  'SPK',
  'VIRTUAL',
  'HUB',
])
