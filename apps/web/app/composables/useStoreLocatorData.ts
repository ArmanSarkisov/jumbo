import type { ComputedRef } from 'vue'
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
}

export function useStoreLocatorData(options: UseStoreLocatorDataOptions) {
  const { state, graphqlFilter, showMap } = options
  const { execute } = useGraphqlClient()

  const atOverrideRef = computed(() => state.value.at)
  const openNowRef = computed(() => state.value.openNow)

  const storesQueryKey = computed(() =>
    JSON.stringify({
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

  function fetchStores(signal?: AbortSignal) {
    return execute(
      GetStoresDocument,
      {
        filter: graphqlFilter.value,
        page: state.value.page,
        pageSize: state.value.pageSize,
        at: state.value.at,
      },
      signal ? { signal } : undefined,
    )
  }

  // Static keys prevent unbounded `_asyncData` cache accumulation across long sessions (CR-009)
  const storesAsync = useAsyncData('stores-list', () => fetchStores(), {
    watch: [storesQueryKey],
  })

  // Split static global facets out of `GetStores` so pagination never re-fetches them (CR-004)
  const facetsAsync = useAsyncData(
    'stores-facets',
    () => execute(GetStoreFilterFacetsDocument, { at: state.value.at }),
    { watch: [atOverrideRef] },
  )

  const {
    data: mapPinsPayload,
    error: mapPinsError,
    refresh: refreshMapPins,
  } = useAsyncData(
    'stores-map-pins',
    () =>
      execute(GetStoreMapPinsDocument, {
        filter: graphqlFilter.value,
        at: state.value.at,
      }),
    {
      server: false,
      lazy: true,
      enabled: showMap,
      watch: [mapPinsQueryKey, showMap],
    },
  )

  const {
    data: storesPayload,
    pending: storesPending,
    error: storesError,
    refresh: rawRefreshStores,
  } = storesAsync

  const {
    storeConnection,
    clockMs,
    isMounted,
    isOffline,
    liveOpenNowCount,
    getHoursByStoreId,
    syncLatestSnapshot,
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

  const ready = Promise.all([storesAsync, facetsAsync]).then(() => {
    syncLatestSnapshot()
  })

  const facets = computed(() => facetsAsync.data.value?.storeFilterFacets ?? null)

  const loadedStoreById = computed(() => {
    const map = new Map<string, StoreCardItem>()
    for (const item of storeConnection.value?.items ?? []) {
      map.set(item.storeId, item)
    }
    return map
  })

  const effectiveOpenNowCount = computed<number | undefined>(() => {
    if (isMounted.value && liveOpenNowCount.value !== null) {
      return liveOpenNowCount.value
    }
    return facets.value?.openNowCount
  })

  const stores = computed<StoreCardItem[]>(() => {
    const rawItems = storeConnection.value?.items ?? []
    if (!isMounted.value) return rawItems

    const liveItems = rawItems.map((item) => applyLiveStatusToStore(item, clockMs.value))
    return state.value.openNow
      ? liveItems.filter((store) => store.openingStatus.isOpen)
      : liveItems
  })

  // Fast-path cached map pins derivation (CR-003): skips `calculateOpeningStatus` on quiet ticks
  const mapPinsState = computed<LiveMapPinsCache>((previous) =>
    deriveLiveMapPinsState({
      rawPins: mapPinsPayload.value?.storeMapPins ?? [],
      isMounted: isMounted.value,
      nowMs: clockMs.value,
      openNowOnly: state.value.openNow,
      previous,
      getHoursByStoreId: (storeId) =>
        getHoursByStoreId(storeId) ??
        loadedStoreById.value.get(storeId)?.openingHours ??
        null,
    }),
  )
  const mapPins = computed<StoreMapPinItem[]>(() => mapPinsState.value.pins)

  const totalCount = computed(() => storeConnection.value?.totalCount ?? 0)
  const paginationRange = computed(() =>
    computePaginationRange(
      state.value.page,
      state.value.pageSize,
      totalCount.value,
      stores.value.length,
    ),
  )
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
    if (showMap.value) {
      void refreshMapPins()
    }
  }

  function retryMapPins() {
    void refreshMapPins()
  }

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
    findLoadedStore,
    retry,
    retryMapPins,
  }
}
