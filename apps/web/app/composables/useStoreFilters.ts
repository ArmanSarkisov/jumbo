import { parseAtOverrideMs } from '@jumbo/opening-hours'
import {
  BOOLEAN_FILTER_KEYS,
  VALID_LOCATION_TYPES,
  type BooleanFilterKey,
} from '~/constants/storeFilters'
import type { LocationType, StoreFilterInput } from '~/graphql/generated/graphql'
import {
  PREFERENCE_COOKIE_KEYS,
  VALID_PAGE_SIZES,
  VALID_VIEW_MODES,
  parseStoredPageSize,
  parseStoredViewMode,
  type ViewMode,
} from '~/utils/preferences'

export type { BooleanFilterKey }

export interface StoreLocatorState extends Record<BooleanFilterKey, boolean> {
  query: string
  city: string
  locationType: LocationType | ''
  page: number
  pageSize: number
  view: ViewMode
  at: string | null
}

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

function parseBool(value: unknown): boolean {
  return value === 'true' || value === '1'
}

function parseString(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return ''
}

export function useStoreFilters() {
  const route = useRoute()
  const router = useRouter()
  const isSecureContext = useRequestURL().protocol === 'https:'

  const cookieOptions = {
    default: () => null,
    maxAge: ONE_YEAR_SECONDS,
    sameSite: 'lax',
    secure: isSecureContext,
    path: '/',
  } as const

  const pageSizeCookie = useCookie<number | null>(PREFERENCE_COOKIE_KEYS.pageSize, cookieOptions)
  const viewCookie = useCookie<ViewMode | null>(PREFERENCE_COOKIE_KEYS.viewMode, cookieOptions)

  const pageSize = computed(() => parseStoredPageSize(pageSizeCookie.value))
  const view = computed<ViewMode>(() => parseStoredViewMode(viewCookie.value))

  const state = computed<StoreLocatorState>(() => {
    const q = route.query
    const rawType = parseString(q.type) as LocationType
    const locationType = VALID_LOCATION_TYPES.has(rawType) ? rawType : ''

    const rawPage = Number.parseInt(parseString(q.page) || '1', 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1

    const atParam = parseString(q.at).trim()
    const validAt = atParam && parseAtOverrideMs(atParam) !== null ? atParam : null

    const booleanFlags = Object.fromEntries(
      BOOLEAN_FILTER_KEYS.map((key) => [key, parseBool(q[key])]),
    ) as Record<BooleanFilterKey, boolean>

    return {
      ...booleanFlags,
      query: parseString(q.q),
      city: parseString(q.city),
      locationType,
      page,
      pageSize: pageSize.value,
      view: view.value,
      at: validAt,
    }
  })

  const graphqlFilter = computed<StoreFilterInput>(() => {
    const s = state.value
    const filter: StoreFilterInput = {}
    if (s.query.trim()) filter.query = s.query.trim()
    if (s.city.trim()) filter.city = s.city.trim()
    if (s.locationType) filter.locationTypes = [s.locationType]
    for (const key of BOOLEAN_FILTER_KEYS) {
      if (s[key]) filter[key] = true
    }
    return filter
  })

  const activeFilterCount = computed(() => Object.keys(graphqlFilter.value).length)

  async function updateQuery(
    patch: Partial<Omit<StoreLocatorState, 'pageSize' | 'view'>>,
    resetPage = true,
  ) {
    const next = {
      ...state.value,
      ...patch,
      page: patch.page ?? (resetPage ? 1 : state.value.page),
    }

    const queryObj: Record<string, string> = {}
    if (next.query.trim()) queryObj.q = next.query.trim()
    if (next.city.trim()) queryObj.city = next.city.trim()
    if (next.locationType) queryObj.type = next.locationType
    for (const key of BOOLEAN_FILTER_KEYS) {
      if (next[key]) queryObj[key] = 'true'
    }
    if (next.page > 1) queryObj.page = String(next.page)
    if (next.at) queryObj.at = next.at

    await router.push({ query: queryObj })
  }

  async function setPageSize(nextSize: number) {
    if (!(VALID_PAGE_SIZES as readonly number[]).includes(nextSize)) return
    pageSizeCookie.value = nextSize
    if (state.value.page > 1) {
      await updateQuery({ page: 1 }, true)
    }
  }

  function setView(nextView: ViewMode) {
    if (!VALID_VIEW_MODES.includes(nextView)) return
    viewCookie.value = nextView
  }

  async function replacePageInUrl(confirmedPage: number) {
    const rawPage = route.query.page
    if (rawPage === undefined) return

    const parsedRaw = Number.parseInt(parseString(rawPage), 10)
    const isAlreadyCanonical =
      Number.isFinite(parsedRaw) &&
      parsedRaw >= 1 &&
      parsedRaw === confirmedPage &&
      parseString(rawPage) === String(confirmedPage)

    if (isAlreadyCanonical) return

    const nextQuery = { ...route.query }
    if (confirmedPage <= 1) {
      delete nextQuery.page
    } else {
      nextQuery.page = String(confirmedPage)
    }

    await router.replace({ query: nextQuery })
  }

  async function resetFilters() {
    const queryObj: Record<string, string> = {}
    if (state.value.at) queryObj.at = state.value.at
    await router.push({ query: queryObj })
  }

  return {
    state,
    graphqlFilter,
    activeFilterCount,
    updateQuery,
    replacePageInUrl,
    setPageSize,
    setView,
    resetFilters,
  }
}
