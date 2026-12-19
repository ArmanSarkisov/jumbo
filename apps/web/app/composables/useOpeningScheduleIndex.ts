import {
  computeOpenStoreIds,
  normalizeWeeklyOpeningHours,
  type StoreScheduleEntry,
} from '@jumbo/opening-hours'
import {
  GetStoreOpeningIndexDocument,
  type GetStoreOpeningIndexQuery,
} from '~/graphql/generated/graphql'

const INDEX_CACHE_KEY = 'jumbo-store-locator:opening-index:v1'
const INDEX_TTL_MS = 60 * 60 * 1000 // 1 hour
const MAX_RETRY_ATTEMPTS = 3
const BASE_RETRY_DELAY_MS = 15_000

interface CachedScheduleIndexPayload {
  scheduleVersion: string
  fetchedAtMs: number
  entries: GetStoreOpeningIndexQuery['storeOpeningIndex']['entries']
}

function readCachedIndex(): CachedScheduleIndexPayload | null {
  if (!import.meta.client) return null
  try {
    const raw = window.sessionStorage.getItem(INDEX_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedScheduleIndexPayload
    if (
      !parsed ||
      typeof parsed.scheduleVersion !== 'string' ||
      typeof parsed.fetchedAtMs !== 'number' ||
      !Array.isArray(parsed.entries)
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeCachedIndex(payload: CachedScheduleIndexPayload): void {
  if (!import.meta.client) return
  try {
    window.sessionStorage.setItem(INDEX_CACHE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore sessionStorage quota / private browsing errors
  }
}

function normalizeEntries(
  rawEntries: GetStoreOpeningIndexQuery['storeOpeningIndex']['entries'],
): StoreScheduleEntry[] {
  return rawEntries.map((entry) => ({
    storeId: entry.storeId,
    openingHours: normalizeWeeklyOpeningHours(entry.openingHours),
  }))
}

/**
 * Loads and caches the compact versioned schedule index for all 806 stores so
 * global open counts and off-page open-set membership transitions are computed locally
 * in < 1 ms per minute tick.
 */
export function useOpeningScheduleIndex(clockMs: Readonly<Ref<number>>) {
  const { execute } = useGraphqlClient()

  const scheduleEntries = shallowRef<StoreScheduleEntry[] | null>(null)
  const scheduleById = shallowRef<ReadonlyMap<string, StoreScheduleEntry['openingHours']>>(new Map())
  const scheduleVersion = ref<string | null>(null)
  const fetchedAtMs = ref<number>(0)
  const isLoading = ref(false)
  const hasError = ref(false)

  let inFlightLoad: Promise<void> | null = null
  let retryAttempts = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let hourlyRefreshTimer: ReturnType<typeof setTimeout> | null = null

  const isReady = computed(() => scheduleEntries.value !== null && scheduleEntries.value.length > 0)

  const openStoreIds = computed<ReadonlySet<string> | null>(() => {
    const entries = scheduleEntries.value
    if (!entries || entries.length === 0) return null
    return computeOpenStoreIds(entries, clockMs.value)
  })

  const liveOpenNowCount = computed<number | null>(() => {
    return openStoreIds.value ? openStoreIds.value.size : null
  })

  function setNormalizedEntries(entries: StoreScheduleEntry[]) {
    scheduleEntries.value = entries
    const map = new Map<string, StoreScheduleEntry['openingHours']>()
    for (const entry of entries) {
      map.set(entry.storeId, entry.openingHours)
    }
    scheduleById.value = map
  }

  function getHoursByStoreId(storeId: string): StoreScheduleEntry['openingHours'] | null {
    return scheduleById.value.get(storeId) ?? null
  }

  function computeOpenIdsAt(timestampMs: number): ReadonlySet<string> | null {
    const entries = scheduleEntries.value
    if (!entries || entries.length === 0) return null
    return computeOpenStoreIds(entries, timestampMs)
  }

  function scheduleStaggeredHourlyRefresh() {
    if (!import.meta.client) return
    if (hourlyRefreshTimer) clearTimeout(hourlyRefreshTimer)
    // Stagger between 55 and 65 minutes to avoid thundering herds in long sessions
    const jitterMs = Math.floor(Math.random() * 10 * 60_000)
    const delayMs = 55 * 60_000 + jitterMs
    hourlyRefreshTimer = setTimeout(() => {
      if (document.visibilityState === 'visible') {
        void loadIndex({ force: true })
      }
      scheduleStaggeredHourlyRefresh()
    }, delayMs)
  }

  function scheduleRetryWithBackoff() {
    if (!import.meta.client || retryAttempts >= MAX_RETRY_ATTEMPTS) return
    if (retryTimer) clearTimeout(retryTimer)
    const delayMs = BASE_RETRY_DELAY_MS * 2 ** retryAttempts
    retryAttempts += 1
    retryTimer = setTimeout(() => {
      retryTimer = null
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void loadIndex({ force: true })
      }
    }, delayMs)
  }

  async function loadIndex(options: { expectedVersion?: string | null; force?: boolean } = {}) {
    if (!import.meta.client) return

    const nowMs = Date.now()
    const versionMatches =
      !options.expectedVersion || scheduleVersion.value === options.expectedVersion
    const isFresh = nowMs - fetchedAtMs.value < INDEX_TTL_MS

    if (!options.force && isReady.value && versionMatches && isFresh) {
      return
    }

    // Try sessionStorage cache first when version matches and cache is fresh
    if (!options.force && !isReady.value) {
      const cached = readCachedIndex()
      if (
        cached &&
        nowMs - cached.fetchedAtMs < INDEX_TTL_MS &&
        (!options.expectedVersion || cached.scheduleVersion === options.expectedVersion)
      ) {
        setNormalizedEntries(normalizeEntries(cached.entries))
        scheduleVersion.value = cached.scheduleVersion
        fetchedAtMs.value = cached.fetchedAtMs
        hasError.value = false
        return
      }
    }

    if (inFlightLoad) {
      return inFlightLoad
    }

    isLoading.value = true
    inFlightLoad = (async () => {
      try {
        const result = await execute(GetStoreOpeningIndexDocument)
        const payload = result.storeOpeningIndex
        setNormalizedEntries(normalizeEntries(payload.entries))
        scheduleVersion.value = payload.scheduleVersion
        fetchedAtMs.value = Date.now()
        hasError.value = false
        retryAttempts = 0
        if (retryTimer) {
          clearTimeout(retryTimer)
          retryTimer = null
        }
        writeCachedIndex({
          scheduleVersion: payload.scheduleVersion,
          fetchedAtMs: fetchedAtMs.value,
          entries: payload.entries,
        })
      } catch {
        hasError.value = true
        scheduleRetryWithBackoff()
      } finally {
        isLoading.value = false
        inFlightLoad = null
      }
    })()

    return inFlightLoad
  }

  function ensureVersion(serverScheduleVersion: string | null | undefined) {
    if (!import.meta.client || !serverScheduleVersion) return
    if (scheduleVersion.value && scheduleVersion.value !== serverScheduleVersion) {
      void loadIndex({ expectedVersion: serverScheduleVersion, force: true })
    } else if (!isReady.value && !inFlightLoad) {
      void loadIndex({ expectedVersion: serverScheduleVersion })
    }
  }

  function checkExpiryOnResume() {
    if (!import.meta.client) return
    if (!isReady.value || Date.now() - fetchedAtMs.value >= INDEX_TTL_MS) {
      void loadIndex({ force: !isReady.value })
    }
  }

  onMounted(() => {
    scheduleStaggeredHourlyRefresh()
  })

  onBeforeUnmount(() => {
    if (retryTimer) clearTimeout(retryTimer)
    if (hourlyRefreshTimer) clearTimeout(hourlyRefreshTimer)
  })

  return {
    isReady,
    isLoading: readonly(isLoading),
    hasError: readonly(hasError),
    scheduleVersion: readonly(scheduleVersion),
    openStoreIds,
    liveOpenNowCount,
    getHoursByStoreId,
    computeOpenIdsAt,
    loadIndex,
    ensureVersion,
    checkExpiryOnResume,
  }
}
