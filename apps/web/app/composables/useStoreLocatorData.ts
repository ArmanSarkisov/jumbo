import { parseAtOverrideMs } from '@jumbo/opening-hours'
import type { ComputedRef } from 'vue'
import type { KeyedStoresPayload } from '~/composables/useLiveStoreReconciliation'
import type { StoreLocatorState } from '~/composables/useStoreFilters'
import {
  GetStoreFilterFacetsDocument,
  GetStoreMapPinsDocument,
  GetStoresDocument,
  type StoreFilterInput,
} from '~/graphql/generated/graphql'
import {
  applyLiveStatusToStore,
  deriveLiveMapPinsState,
  type LiveMapPinsCache,
  type StoreCardItem,
  type StoreMapPinItem,
} from '~/utils/liveStoreStatus'
import { computePaginationRange } from '~/utils/pagination'

export interface UseStoreLocatorDataOptions {
  state: ComputedRef<StoreLocatorState>
  graphqlFilter: ComputedRef<StoreFilterInput>
  showMap: ComputedRef<boolean>
  onCanonicalPage?: (confirmedPage: number) => void
}

interface KeyedMapPinsPayload {
  requestKey: string
  pins: StoreMapPinItem[]
}

function buildStoresQueryKey(params: {
  filter: StoreFilterInput
  page: number
  pageSize: number
  at: string | null
}): string {
  return JSON.stringify(params)
}

export function useStoreLocatorData(options: UseStoreLocatorDataOptions) {
  const { state, graphqlFilter, showMap, onCanonicalPage } = options
  const { execute } = useGraphqlClient()

  const atOverrideRef = computed(() => state.value.at)
  const openNowRef = computed(() => state.value.openNow)

  const storesQueryKey = computed(() =>
    buildStoresQueryKey({
      filter: graphqlFilter.value,
      page: state.value.page,
      pageSize: state.value.pageSize,
      at: state.value.at,
    }),
  )

  const mapPinsQueryKey = computed(() =>
    JSON.stringify({
      filter: graphqlFilter.value,
      at: state.value.at,
    }),
  )

  let storesFetchController: AbortController | null = null
  let mapPinsFetchController: AbortController | null = null
  let reusableCanonicalEntry: KeyedStoresPayload | null = null

  async function fetchStores(signal?: AbortSignal): Promise<KeyedStoresPayload> {
    const capturedKey = storesQueryKey.value
    const requestAt = state.value.at
    const requestStartMs = import.meta.client ? Date.now() : 0

    const payload = await execute(
      GetStoresDocument,
      {
        filter: graphqlFilter.value,
        page: state.value.page,
        pageSize: state.value.pageSize,
        at: requestAt,
      },
      signal ? { signal } : undefined,
    )

    return {
      requestKey: capturedKey,
      payload,
      observedServerTime:
        import.meta.client && !requestAt
          ? {
              requestStartMs,
              requestEndMs: Date.now(),
              serverTimeIso: payload.stores.asOf,
            }
          : null,
    }
  }

  const storesAsync = useAsyncData<KeyedStoresPayload>(
    'stores-list',
    () => {
      if (reusableCanonicalEntry && reusableCanonicalEntry.requestKey === storesQueryKey.value) {
        const reused = reusableCanonicalEntry
        reusableCanonicalEntry = null
        return Promise.resolve(reused)
      }
      reusableCanonicalEntry = null

      if (!import.meta.client) {
        return fetchStores()
      }
      storesFetchController?.abort()
      storesFetchController = new AbortController()
      return fetchStores(storesFetchController.signal)
    },
    { watch: [storesQueryKey] },
  )

  const facetsAsync = useAsyncData(
    'stores-facets',
    () => execute(GetStoreFilterFacetsDocument, { at: state.value.at }),
    { watch: [atOverrideRef] },
  )

  const acceptedMapPins = shallowRef<StoreMapPinItem[]>([])

  const {
    data: mapPinsPayload,
    error: mapPinsError,
    refresh: refreshMapPins,
  } = useAsyncData<KeyedMapPinsPayload>(
    'stores-map-pins',
    async () => {
      const capturedKey = mapPinsQueryKey.value
      mapPinsFetchController?.abort()
      mapPinsFetchController = new AbortController()
      const result = await execute(
        GetStoreMapPinsDocument,
        {
          filter: graphqlFilter.value,
          at: state.value.at,
        },
        { signal: mapPinsFetchController.signal },
      )
      return {
        requestKey: capturedKey,
        pins: result.storeMapPins,
      }
    },
    {
      server: false,
      lazy: true,
      enabled: showMap,
      watch: [mapPinsQueryKey, showMap],
    },
  )

  watch(
    mapPinsPayload,
    (entry) => {
      if (!entry || entry.requestKey !== mapPinsQueryKey.value) return
      acceptedMapPins.value = entry.pins
    },
    { immediate: true, flush: 'sync' },
  )

  const {
    data: storesPayload,
    pending: storesPending,
    error: storesError,
    refresh: rawRefreshStores,
  } = storesAsync

  const {
    storeConnection,
    acceptedRequestKey,
    clockMs,
    isFrozen,
    isMounted,
    isOffline,
    liveOpenNowCount,
    scheduleRevision,
    scheduleIndexHasError,
    getHoursByStoreId,
    reloadScheduleIndex,
    rekeyAcceptedSnapshot,
  } = useLiveStoreReconciliation({
    storesPayload,
    storesQueryKey,
    atOverride: atOverrideRef,
    openNow: openNowRef,
    fetchStores,
    onStoresReconciled: () => {
      if (showMap.value) {
        void refreshMapPins()
      }
    },
  })

  const ready = Promise.all([storesAsync, facetsAsync]).then(() => undefined)

  watch(
    [storeConnection, isMounted, storesPending],
    ([connection, mounted, pending]) => {
      if (
        !mounted ||
        pending ||
        !connection ||
        acceptedRequestKey.value !== storesQueryKey.value
      ) {
        return
      }

      const confirmedPage = connection.page
      if (confirmedPage !== state.value.page) {
        const canonicalKey = buildStoresQueryKey({
          filter: graphqlFilter.value,
          page: confirmedPage,
          pageSize: state.value.pageSize,
          at: state.value.at,
        })
        rekeyAcceptedSnapshot(canonicalKey)
        reusableCanonicalEntry = {
          requestKey: canonicalKey,
          payload: { stores: connection },
          observedServerTime: null,
        }
      }

      onCanonicalPage?.(confirmedPage)
    },
  )

  const facets = computed(() => facetsAsync.data.value?.storeFilterFacets ?? null)

  const loadedStoreById = computed(() => {
    const map = new Map<string, StoreCardItem>()
    for (const item of storeConnection.value?.items ?? []) {
      map.set(item.storeId, item)
    }
    return map
  })

  const effectiveOpenNowCount = computed<number | undefined>(() => {
    if (!isMounted.value || isFrozen.value) {
      return facets.value?.openNowCount
    }
    if (liveOpenNowCount.value !== null) {
      return liveOpenNowCount.value
    }
    if (scheduleIndexHasError.value) {
      return undefined
    }
    const facetsAsOfMs = parseAtOverrideMs(facets.value?.asOf)
    if (
      facetsAsOfMs !== null &&
      Math.floor(clockMs.value / 60_000) !== Math.floor(facetsAsOfMs / 60_000)
    ) {
      return undefined
    }
    return facets.value?.openNowCount
  })

  const stores = computed<StoreCardItem[]>(() => {
    const rawItems = storeConnection.value?.items ?? []
    if (!isMounted.value) return rawItems

    void scheduleRevision.value
    const liveItems = rawItems.map((item) =>
      applyLiveStatusToStore(item, clockMs.value, getHoursByStoreId(item.storeId)),
    )
    return state.value.openNow
      ? liveItems.filter((store) => store.openingStatus.isOpen)
      : liveItems
  })

  const mapPinsState = computed<LiveMapPinsCache>((previous) => {
    const revision = scheduleRevision.value
    const indexUnavailable =
      isMounted.value && !isFrozen.value && scheduleIndexHasError.value && liveOpenNowCount.value === null
    const pageScheduleFallbackKey =
      revision === 0
        ? (storeConnection.value?.items ?? []).map((item) => item.storeId).join(',')
        : ''

    return deriveLiveMapPinsState({
      rawPins: acceptedMapPins.value,
      isMounted: isMounted.value,
      nowMs: clockMs.value,
      openNowOnly: state.value.openNow,
      scheduleKey: `${revision}:${pageScheduleFallbackKey}`,
      indexUnavailable,
      previous,
      getHoursByStoreId: (storeId) =>
        getHoursByStoreId(storeId) ??
        loadedStoreById.value.get(storeId)?.openingHours ??
        null,
    })
  })
  const mapPins = computed<StoreMapPinItem[]>(() => mapPinsState.value.pins)

  const totalCount = computed(() => storeConnection.value?.totalCount ?? 0)
  const paginationRange = computed(() => {
    const connection = storeConnection.value
    if (!connection) return { from: 0, to: 0 }
    return computePaginationRange(
      connection.page,
      connection.pageSize,
      connection.totalCount,
      stores.value.length,
    )
  })
  const rangeFrom = computed(() => paginationRange.value.from)
  const rangeTo = computed(() => paginationRange.value.to)

  function findLoadedStore(storeId: string): StoreCardItem | undefined {
    return loadedStoreById.value.get(storeId)
  }

  function retry() {
    rawRefreshStores()
    if (facetsAsync.error.value) {
      void facetsAsync.refresh()
    }
    if (scheduleIndexHasError.value) {
      reloadScheduleIndex()
    }
    if (showMap.value) {
      void refreshMapPins()
    }
  }

  function retryMapPins() {
    void refreshMapPins()
  }

  onBeforeUnmount(() => {
    storesFetchController?.abort()
    mapPinsFetchController?.abort()
  })

  return {
    ready,
    storesQueryKey,
    mapPinsQueryKey,
    storeConnection,
    facets,
    stores,
    storesPending,
    storesError,
    mapPins,
    mapPinsError,
    effectiveOpenNowCount,
    totalCount,
    rangeFrom,
    rangeTo,
    clockMs,
    isMounted,
    isOffline,
    getHoursByStoreId,
    findLoadedStore,
    retry,
    retryMapPins,
  }
}
