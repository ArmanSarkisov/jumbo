import type { LocationType, StoreFilterInput } from '~/graphql/generated/graphql'
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_VIEW_MODE,
  PREFERENCE_STORAGE_KEYS,
  VALID_PAGE_SIZES,
  VALID_VIEW_MODES,
  parseStoredPageSize,
  parseStoredViewMode,
  type ViewMode,
} from '~/utils/preferences'

export interface StoreLocatorState {
  query: string
  city: string
  openNow: boolean
  locationType: LocationType | ''
  freeParking: boolean
  homeDelivery: boolean
  collection: boolean
  selfScan: boolean
  wifi: boolean
  flowers: boolean
  liquorService: boolean
  page: number
  pageSize: number
  view: ViewMode
  at: string | null
}

const VALID_LOCATION_TYPES = new Set<LocationType>([
  'SUPERMARKET',
  'SUPERMARKET_PICK_UP_POINT',
  'PICK_UP_POINT',
  'SPK',
  'VIRTUAL',
  'HUB',
])

function parseBool(value: unknown): boolean {
  return value === 'true' || value === '1'
}

function parseString(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return ''
}

function safeReadLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeWriteLocalStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function useStoreFilters() {
  const route = useRoute()
  const router = useRouter()

  // User display preferences persisted in localStorage (hydrated onMounted to avoid SSR mismatches)
  const pageSize = useState<number>('store-locator:pageSize', () => DEFAULT_PAGE_SIZE)
  const view = useState<ViewMode>('store-locator:viewMode', () => DEFAULT_VIEW_MODE)

  onMounted(() => {
    const storedPageSize = parseStoredPageSize(
      safeReadLocalStorage(PREFERENCE_STORAGE_KEYS.pageSize),
    )
    const storedView = parseStoredViewMode(
      safeReadLocalStorage(PREFERENCE_STORAGE_KEYS.viewMode),
    )

    if (storedPageSize !== pageSize.value) {
      pageSize.value = storedPageSize
    }
    if (storedView !== view.value) {
      view.value = storedView
    }
  })

  const state = computed<StoreLocatorState>(() => {
    const q = route.query
    const rawType = parseString(q.type) as LocationType
    const locationType = VALID_LOCATION_TYPES.has(rawType) ? rawType : ''

    const rawPage = Number.parseInt(parseString(q.page) || '1', 10)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1

    const atParam = parseString(q.at).trim()

    return {
      query: parseString(q.q),
      city: parseString(q.city),
      openNow: parseBool(q.openNow),
      locationType,
      freeParking: parseBool(q.freeParking),
      homeDelivery: parseBool(q.homeDelivery),
      collection: parseBool(q.collection),
      selfScan: parseBool(q.selfScan),
      wifi: parseBool(q.wifi),
      flowers: parseBool(q.flowers),
      liquorService: parseBool(q.liquorService),
      page,
      pageSize: pageSize.value,
      view: view.value,
      at: atParam || null,
    }
  })

  const graphqlFilter = computed<StoreFilterInput>(() => {
    const s = state.value
    const filter: StoreFilterInput = {}
    if (s.query.trim()) filter.query = s.query.trim()
    if (s.city.trim()) filter.city = s.city.trim()
    if (s.openNow) filter.openNow = true
    if (s.locationType) filter.locationTypes = [s.locationType]
    if (s.freeParking) filter.freeParking = true
    if (s.homeDelivery) filter.homeDelivery = true
    if (s.collection) filter.collection = true
    if (s.selfScan) filter.selfScan = true
    if (s.wifi) filter.wifi = true
    if (s.flowers) filter.flowers = true
    if (s.liquorService) filter.liquorService = true
    return filter
  })

  const activeFilterCount = computed(() => {
    const s = state.value
    let count = 0
    if (s.query.trim()) count += 1
    if (s.city.trim()) count += 1
    if (s.openNow) count += 1
    if (s.locationType) count += 1
    if (s.freeParking) count += 1
    if (s.homeDelivery) count += 1
    if (s.collection) count += 1
    if (s.selfScan) count += 1
    if (s.wifi) count += 1
    if (s.flowers) count += 1
    if (s.liquorService) count += 1
    return count
  })

  async function updateQuery(
    patch: Partial<Omit<StoreLocatorState, 'pageSize' | 'view'>>,
    resetPage = true,
  ) {
    const next = {
      ...state.value,
      ...patch,
      page: resetPage ? (patch.page ?? 1) : (patch.page ?? state.value.page),
    }

    const queryObj: Record<string, string> = {}
    if (next.query.trim()) queryObj.q = next.query.trim()
    if (next.city.trim()) queryObj.city = next.city.trim()
    if (next.openNow) queryObj.openNow = 'true'
    if (next.locationType) queryObj.type = next.locationType
    if (next.freeParking) queryObj.freeParking = 'true'
    if (next.homeDelivery) queryObj.homeDelivery = 'true'
    if (next.collection) queryObj.collection = 'true'
    if (next.selfScan) queryObj.selfScan = 'true'
    if (next.wifi) queryObj.wifi = 'true'
    if (next.flowers) queryObj.flowers = 'true'
    if (next.liquorService) queryObj.liquorService = 'true'
    if (next.page > 1) queryObj.page = String(next.page)
    if (next.at) queryObj.at = next.at

    await router.push({ query: queryObj })
  }

  async function setPageSize(nextSize: number) {
    if (!(VALID_PAGE_SIZES as readonly number[]).includes(nextSize)) return
    pageSize.value = nextSize
    if (import.meta.client) {
      safeWriteLocalStorage(PREFERENCE_STORAGE_KEYS.pageSize, String(nextSize))
    }
    if (state.value.page > 1) {
      await updateQuery({ page: 1 }, true)
    }
  }

  function setView(nextView: ViewMode) {
    if (!(VALID_VIEW_MODES as readonly string[]).includes(nextView)) return
    view.value = nextView
    if (import.meta.client) {
      safeWriteLocalStorage(PREFERENCE_STORAGE_KEYS.viewMode, nextView)
    }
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
    setPageSize,
    setView,
    resetFilters,
  }
}
