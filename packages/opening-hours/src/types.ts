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

export interface StoreScheduleEntry {
  storeId: string
  openingHours: WeeklyOpeningHours
}

export interface OpeningStatusEvaluator {
  evaluate(hours: WeeklyOpeningHours | WeeklyOpeningHoursInput): OpeningStatus
  isOpen(hours: WeeklyOpeningHours | WeeklyOpeningHoursInput): boolean
}

export interface CalendarDate {
  year: number
  month: number
  day: number
  weekdayIndex: number
}

export interface ZonedWallClock extends CalendarDate {
  hour: number
  minute: number
}
