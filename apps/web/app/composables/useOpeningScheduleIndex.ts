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
 * Lazily loads and caches the compact versioned schedule index for all 806 stores
 * when live `openNow` membership tracking is needed, computing open store IDs in < 1 ms.
 */
export function useOpeningScheduleIndex(clockMs: Readonly<Ref<number>>) {
  const { execute } = useGraphqlClient()

  const scheduleEntries = shallowRef<StoreScheduleEntry[] | null>(null)
  const scheduleById = shallowRef<ReadonlyMap<string, StoreScheduleEntry['openingHours']>>(new Map())
  const scheduleVersion = ref<string | null>(null)
  const fetchedAtMs = ref<number>(0)
  const hasError = ref(false)
  const hasBeenRequested = ref(false)

  let inFlightLoad: Promise<void> | null = null
  let activeAbortController: AbortController | null = null
  let retryAttempts = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null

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
    hasBeenRequested.value = true

    const nowMs = Date.now()
    const versionMatches =
      !options.expectedVersion || scheduleVersion.value === options.expectedVersion
    const isFresh = nowMs - fetchedAtMs.value < INDEX_TTL_MS

    if (!options.force && isReady.value && versionMatches && isFresh) {
      return
    }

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

    activeAbortController?.abort()
    activeAbortController = new AbortController()
    const signal = activeAbortController.signal

    inFlightLoad = (async () => {
      try {
        const result = await execute(GetStoreOpeningIndexDocument, undefined, { signal })
        if (signal.aborted) return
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
        if (signal.aborted) return
        hasError.value = true
        scheduleRetryWithBackoff()
      } finally {
        inFlightLoad = null
      }
    })()

    return inFlightLoad
  }

  function ensureVersion(serverScheduleVersion: string | null | undefined) {
    if (!import.meta.client || !serverScheduleVersion || !hasBeenRequested.value) return
    if (scheduleVersion.value && scheduleVersion.value !== serverScheduleVersion) {
      void loadIndex({ expectedVersion: serverScheduleVersion, force: true })
    } else if (!isReady.value && !inFlightLoad) {
      void loadIndex({ expectedVersion: serverScheduleVersion })
    }
  }

  function checkExpiryOnResume() {
    if (!import.meta.client || !hasBeenRequested.value) return
    if (!isReady.value || Date.now() - fetchedAtMs.value >= INDEX_TTL_MS) {
      void loadIndex({ force: !isReady.value })
    }
  }

  onBeforeUnmount(() => {
    activeAbortController?.abort()
    if (retryTimer) clearTimeout(retryTimer)
  })

  return {
    isReady,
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
