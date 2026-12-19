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
