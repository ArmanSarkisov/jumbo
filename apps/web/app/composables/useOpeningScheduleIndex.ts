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

type RawScheduleEntries = GetStoreOpeningIndexQuery['storeOpeningIndex']['entries']

interface CachedScheduleIndexPayload {
  scheduleVersion: string
  fetchedAtMs: number
  entries: RawScheduleEntries
}

function isFresh(timestampMs: number, nowMs = Date.now()): boolean {
  return nowMs - timestampMs < INDEX_TTL_MS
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

function normalizeEntries(rawEntries: RawScheduleEntries): StoreScheduleEntry[] {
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
  const scheduleVersion = ref<string | null>(null)
  const hasError = ref(false)

  let fetchedAtMs = 0
  let hasBeenRequested = false
  let inFlightLoad: Promise<void> | null = null
  let activeAbortController: AbortController | null = null
  let retryAttempts = 0
  let retryTimer: ReturnType<typeof setTimeout> | null = null

  const hasEntries = () => Boolean(scheduleEntries.value?.length)

  const scheduleById = computed<ReadonlyMap<string, StoreScheduleEntry['openingHours']>>(
    () =>
      new Map(
        (scheduleEntries.value ?? []).map((entry) => [entry.storeId, entry.openingHours]),
      ),
  )

  function computeOpenIdsAt(timestampMs: number): ReadonlySet<string> | null {
    const entries = scheduleEntries.value
    if (!entries || entries.length === 0) return null
    return computeOpenStoreIds(entries, timestampMs)
  }

  const openStoreIds = computed<ReadonlySet<string> | null>(() =>
    computeOpenIdsAt(clockMs.value),
  )

  const liveOpenNowCount = computed<number | null>(() => openStoreIds.value?.size ?? null)

  function getHoursByStoreId(storeId: string): StoreScheduleEntry['openingHours'] | null {
    return scheduleById.value.get(storeId) ?? null
  }

  function clearRetryTimer() {
    if (!retryTimer) return
    clearTimeout(retryTimer)
    retryTimer = null
  }

  function applyPayload(
    rawEntries: RawScheduleEntries,
    version: string,
    timestampMs: number,
  ) {
    scheduleEntries.value = normalizeEntries(rawEntries)
    scheduleVersion.value = version
    fetchedAtMs = timestampMs
    hasError.value = false
    retryAttempts = 0
    clearRetryTimer()
  }

  function scheduleRetryWithBackoff() {
    if (!import.meta.client || retryAttempts >= MAX_RETRY_ATTEMPTS) return
    clearRetryTimer()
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
    hasBeenRequested = true

    const nowMs = Date.now()
    const versionMatches =
      !options.expectedVersion || scheduleVersion.value === options.expectedVersion

    if (!options.force && hasEntries() && versionMatches && isFresh(fetchedAtMs, nowMs)) {
      return
    }

    if (!options.force && !hasEntries()) {
      const cached = readCachedIndex()
      if (
        cached &&
        isFresh(cached.fetchedAtMs, nowMs) &&
        (!options.expectedVersion || cached.scheduleVersion === options.expectedVersion)
      ) {
        applyPayload(cached.entries, cached.scheduleVersion, cached.fetchedAtMs)
        return
      }
    }

    if (!options.force && inFlightLoad) {
      return inFlightLoad
    }

    activeAbortController?.abort()
    const controller = new AbortController()
    activeAbortController = controller
    const { signal } = controller

    inFlightLoad = (async () => {
      try {
        const result = await execute(GetStoreOpeningIndexDocument, undefined, { signal })
        if (signal.aborted) return
        const payload = result.storeOpeningIndex
        const completedAtMs = Date.now()
        applyPayload(payload.entries, payload.scheduleVersion, completedAtMs)
        writeCachedIndex({
          scheduleVersion: payload.scheduleVersion,
          fetchedAtMs: completedAtMs,
          entries: payload.entries,
        })
      } catch {
        if (signal.aborted) return
        hasError.value = true
        scheduleRetryWithBackoff()
      } finally {
        if (activeAbortController === controller) {
          inFlightLoad = null
        }
      }
    })()

    return inFlightLoad
  }

  function ensureVersion(serverScheduleVersion: string | null | undefined) {
    if (!import.meta.client || !serverScheduleVersion || !hasBeenRequested) return
    if (scheduleVersion.value && scheduleVersion.value !== serverScheduleVersion) {
      void loadIndex({ expectedVersion: serverScheduleVersion, force: true })
    } else if (!hasEntries() && !inFlightLoad) {
      void loadIndex({ expectedVersion: serverScheduleVersion })
    }
  }

  function checkExpiryOnResume() {
    if (!import.meta.client || !hasBeenRequested) return
    if (!hasEntries() || !isFresh(fetchedAtMs)) {
      void loadIndex({ force: !hasEntries() })
    }
  }

  onBeforeUnmount(() => {
    activeAbortController?.abort()
    clearRetryTimer()
  })

  return {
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
