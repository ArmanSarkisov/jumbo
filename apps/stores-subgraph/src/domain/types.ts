export const LOCATION_TYPES = [
  'SUPERMARKET',
  'SUPERMARKET_PICK_UP_POINT',
  'PICK_UP_POINT',
  'SPK',
  'VIRTUAL',
  'HUB',
] as const

export type LocationType = (typeof LOCATION_TYPES)[number]

export const PARKING_TYPES = ['FREE', 'PAID', 'ZONE', 'NO_INFO'] as const
export type ParkingType = (typeof PARKING_TYPES)[number]

export const PICK_UP_TYPES = ['NONE', 'INSIDE', 'OUTSIDE'] as const
export type PickUpType = (typeof PICK_UP_TYPES)[number]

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

export interface StoreAddress {
  street: string
  houseNumber: string | null
  postalCode: string
  formattedPostalCode: string
  city: string
  displayCity: string
  state: string | null
  countryCode: string
  formattedStreet: string
  formattedAddress: string
}

export interface GeoCoordinates {
  latitude: number
  longitude: number
  wasNormalized: boolean
}

export interface StoreFacilities {
  cookingStudio: boolean
  dryCleaning: boolean
  flowers: boolean
  kitchen: boolean
  liquorService: boolean
  locationType: LocationType
  parking: ParkingType
  pharmacy: boolean
  photoService: boolean
  pickUpType: PickUpType
  postOffice: boolean
  selfCheckout: boolean
  selfScan: boolean
  wifi: boolean
}

export interface CommerceChannel {
  available: boolean
  availability: {
    startsOn: string | null
    endsOn: string | null
  }
}

export interface StoreCommerce {
  inStore: CommerceChannel
  homeDelivery: CommerceChannel
  collection: CommerceChannel
}

export interface DayOpeningHours {
  opensAt: string
  closesAt: string
  opensAtMinutes: number
  closesAtMinutes: number
  isOvernight: boolean
}

export type WeeklyOpeningHours = Record<DayKey, DayOpeningHours | null>

export interface NextOpening {
  relation: OpeningRelation
  dayOfWeek: DayOfWeek
  opensAt: string
  daysAhead: number
  instantMs: number
  instant: string
}

export interface OpeningStatus {
  isOpen: boolean
  hasOpeningHours: boolean
  todayDay: DayOfWeek
  closesAt: string | null
  closesAtInstantMs: number | null
  closesAtInstant: string | null
  nextOpening: NextOpening | null
}

export interface ParsedStore {
  storeId: string
  complexNumber: number
  name: string
  websiteUrl: string | null
  address: StoreAddress
  coordinates: GeoCoordinates | null
  facilities: StoreFacilities
  commerce: StoreCommerce
  openingHours: WeeklyOpeningHours
  /** Pre-computed normalized fields for fast, diacritic-insensitive search */
  searchIndex: {
    name: string
    city: string
    street: string
    postalCode: string
    formattedPostalCode: string
    state: string
    storeId: string
    combined: string
  }
}

export interface StoreFilterCriteria {
  query?: string | null
  city?: string | null
  openNow?: boolean | null
  locationTypes?: readonly LocationType[] | null
  freeParking?: boolean | null
  homeDelivery?: boolean | null
  collection?: boolean | null
  selfScan?: boolean | null
  wifi?: boolean | null
  flowers?: boolean | null
  liquorService?: boolean | null
}

export interface PaginatedStoresResult {
  items: ParsedStore[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface SearchSuggestionItem {
  id: string
  kind: 'CITY' | 'STORE'
  label: string
  secondaryLabel: string | null
  storeId: string | null
  city: string | null
  matchCount: number | null
}
