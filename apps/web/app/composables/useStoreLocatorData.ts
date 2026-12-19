import { parseAtOverrideMs } from '@jumbo/opening-hours'
import type { ComputedRef } from 'vue'
import type { StoreLocatorState } from '~/composables/useStoreFilters'
import {
  GetStoreFilterFacetsDocument,
  GetStoreMapPinsDocument,
  GetStoresDocument,
  type GetStoresQuery,
  type StoreFilterInput,
} from '~/graphql/generated/graphql'
import {
  applyLiveStatusToMapPins,
  applyLiveStatusToStore,
  type StoreCardItem,
  type StoreMapPinItem,
} from '~/utils/liveStoreStatus'
import {
  createCoalescedRefreshRunner,
  hasOpenMembershipChanged,
  shouldAcceptSearchSnapshot,
  type SnapshotGuardMetadata,
} from '~/utils/openNowReconciler'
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

  // Static keys prevent unbounded `_asyncData` cache accumulation across long sessions (CR-009)
  const storesAsync = useAsyncData(
    'stores-list',
    () =>
      execute(GetStoresDocument, {
        filter: graphqlFilter.value,
        page: state.value.page,
        pageSize: state.value.pageSize,
        at: state.value.at,
      }),
    { watch: [storesQueryKey] },
  )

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

  const acceptedStoresPayload = shallowRef<GetStoresQuery | null>(storesPayload.value ?? null)
  const lastAcceptedSnapshot = ref<SnapshotGuardMetadata | null>(null)

  function recordSnapshot(payload: GetStoresQuery | null | undefined, requestKey: string) {
    if (!payload) return
    acceptedStoresPayload.value = payload
    const asOfMs = parseAtOverrideMs(payload.stores.asOf) ?? Date.now()
    lastAcceptedSnapshot.value = {
      requestKey,
      asOfMs,
      scheduleVersion: payload.stores.scheduleVersion,
    }
  }

  recordSnapshot(storesPayload.value, storesQueryKey.value)

  const initialAsOfRef = computed(() => acceptedStoresPayload.value?.stores.asOf ?? null)

  const { clockMs, isFrozen, isMounted, isOffline, syncFromSnapshotAsOf } =
    useLiveOpeningClock({
      atOverride: atOverrideRef,
      initialAsOfIso: initialAsOfRef,
      onBoundaryTick: () => reconcileOpenNowMembership(),
      onVisibilityResume: () => {
        scheduleIndex.checkExpiryOnResume()
        reconcileOpenNowMembership()
      },
      onOnlineReconnect: () => {
        scheduleIndex.checkExpiryOnResume()
        reconcileOpenNowMembership({ forceRefreshIfFiltered: true })
      },
    })

  const scheduleIndex = useOpeningScheduleIndex(clockMs)

  let activeRefreshToken = 0
  let refreshAbortController: AbortController | null = null

  const coalescedRefresh = createCoalescedRefreshRunner(async () => {
    if (isFrozen.value || isOffline.value) return
    const expectedKey = storesQueryKey.value
    const token = ++activeRefreshToken
    refreshAbortController?.abort()
    refreshAbortController = new AbortController()

    try {
      const fresh = await execute(
        GetStoresDocument,
        {
          filter: graphqlFilter.value,
          page: state.value.page,
          pageSize: state.value.pageSize,
          at: state.value.at,
        },
        { signal: refreshAbortController.signal },
      )

      if (token !== activeRefreshToken) return

      const asOfMs = parseAtOverrideMs(fresh.stores.asOf) ?? clockMs.value
      const accepted = shouldAcceptSearchSnapshot({
        incoming: {
          requestKey: expectedKey,
          asOfMs,
          scheduleVersion: fresh.stores.scheduleVersion,
        },
        expectedRequestKey: storesQueryKey.value,
        lastAccepted: lastAcceptedSnapshot.value,
        isFrozen: isFrozen.value,
      })

      if (!accepted) return

      recordSnapshot(fresh, expectedKey)
      scheduleIndex.ensureVersion(fresh.stores.scheduleVersion)
      if (showMap.value) {
        void refreshMapPins()
      }

      const postOpenIds = scheduleIndex.computeOpenIdsAt(asOfMs)
      const currentOpenIds = scheduleIndex.openStoreIds.value
      if (state.value.openNow && hasOpenMembershipChanged(postOpenIds, currentOpenIds)) {
        void coalescedRefresh.trigger()
      }
    } catch {
      // Keep local statuses active; error surfaces on user-initiated fetches
    }
  })

  function reconcileOpenNowMembership(options: { forceRefreshIfFiltered?: boolean } = {}) {
    if (!isMounted.value || isFrozen.value || isOffline.value) return
    if (!state.value.openNow) return

    if (scheduleIndex.hasError.value || options.forceRefreshIfFiltered) {
      void coalescedRefresh.trigger()
      return
    }

    const snapshot = lastAcceptedSnapshot.value
    if (!snapshot) return

    const snapshotOpenIds = scheduleIndex.computeOpenIdsAt(snapshot.asOfMs)
    const currentOpenIds = scheduleIndex.openStoreIds.value
    if (hasOpenMembershipChanged(snapshotOpenIds, currentOpenIds)) {
      void coalescedRefresh.trigger()
    }
  }

  function acceptIncomingPayload(incoming: GetStoresQuery | null | undefined) {
    if (!incoming) return
    const expectedKey = storesQueryKey.value
    const asOfMs = parseAtOverrideMs(incoming.stores.asOf) ?? clockMs.value

    const accepted = shouldAcceptSearchSnapshot({
      incoming: {
        requestKey: expectedKey,
        asOfMs,
        scheduleVersion: incoming.stores.scheduleVersion,
      },
      expectedRequestKey: expectedKey,
      lastAccepted: lastAcceptedSnapshot.value,
      isFrozen: isFrozen.value,
    })

    if (!accepted) return

    recordSnapshot(incoming, expectedKey)
    syncFromSnapshotAsOf(incoming.stores.asOf)
    scheduleIndex.ensureVersion(incoming.stores.scheduleVersion)
  }

  watch(storesPayload, acceptIncomingPayload, { immediate: true })

  // Lazily load the 806-store schedule index only when `openNow` is active (CR-005)
  function ensureScheduleIndexLoaded() {
    if (!isMounted.value || !state.value.openNow) return
    const initialVersion = acceptedStoresPayload.value?.stores.scheduleVersion ?? null
    void scheduleIndex.loadIndex({ expectedVersion: initialVersion }).then(() => {
      reconcileOpenNowMembership()
    })
  }

  watch(
    () => state.value.openNow,
    (openNow) => {
      if (openNow) {
        ensureScheduleIndexLoaded()
      }
    },
  )

  watch(
    () => scheduleIndex.scheduleVersion.value,
    (nextVersion) => {
      if (nextVersion) {
        reconcileOpenNowMembership()
      }
    },
  )

  watch(storesQueryKey, () => {
    refreshAbortController?.abort()
    coalescedRefresh.reset()
  })

  onMounted(() => {
    ensureScheduleIndexLoaded()
  })

  onBeforeUnmount(() => {
    refreshAbortController?.abort()
  })

  const ready = Promise.all([storesAsync, facetsAsync]).then(() => {
    acceptIncomingPayload(storesPayload.value)
  })

  const storeConnection = computed(() => acceptedStoresPayload.value?.stores ?? null)
  const facets = computed(() => facetsAsync.data.value?.storeFilterFacets ?? null)

  const loadedStoreById = computed(() => {
    const map = new Map<string, StoreCardItem>()
    for (const item of storeConnection.value?.items ?? []) {
      map.set(item.storeId, item)
    }
    return map
  })

  const effectiveOpenNowCount = computed<number | undefined>(() => {
    if (isMounted.value && scheduleIndex.liveOpenNowCount.value !== null) {
      return scheduleIndex.liveOpenNowCount.value
    }
    return facets.value?.openNowCount
  })

  const stores = computed<StoreCardItem[]>(() => {
    const rawItems = storeConnection.value?.items ?? []
    const liveItems = isMounted.value
      ? rawItems.map((item) => applyLiveStatusToStore(item, clockMs.value))
      : rawItems

    if (isMounted.value && state.value.openNow) {
      return liveItems.filter((store) => store.openingStatus.isOpen)
    }

    return liveItems
  })

  // Fast-path cached map pins derivation (CR-003): skips `calculateOpeningStatus` on quiet ticks
  let cachedPinsSource: readonly StoreMapPinItem[] | null = null
  let cachedPinsOpenNowOnly = false
  let cachedPinsResult: StoreMapPinItem[] = []
  let cachedPinsDayKey: string | null = null

  const mapPins = computed<StoreMapPinItem[]>(() => {
    const rawPins = mapPinsPayload.value?.storeMapPins ?? []
    if (!isMounted.value) return rawPins

    const sourceChanged =
      rawPins !== cachedPinsSource || state.value.openNow !== cachedPinsOpenNowOnly
    const basePins = sourceChanged ? rawPins : cachedPinsResult
    const prevDayKey = sourceChanged ? null : cachedPinsDayKey

    const result = applyLiveStatusToMapPins({
      pins: basePins,
      nowMs: clockMs.value,
      openNowOnly: state.value.openNow,
      previousAmsterdamDayKey: prevDayKey,
      getHoursByStoreId: (storeId) =>
        scheduleIndex.getHoursByStoreId(storeId) ??
        loadedStoreById.value.get(storeId)?.openingHours ??
        null,
    })

    cachedPinsSource = rawPins
    cachedPinsOpenNowOnly = state.value.openNow
    cachedPinsResult = result.pins
    cachedPinsDayKey = result.amsterdamDayKey
    return result.pins
  })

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
