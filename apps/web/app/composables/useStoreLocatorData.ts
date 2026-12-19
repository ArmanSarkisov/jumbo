import { parseAtOverrideMs } from '@jumbo/opening-hours'
import type { ComputedRef } from 'vue'
import type { StoreLocatorState } from '~/composables/useStoreFilters'
import {
  GetStoreByIdDocument,
  GetStoreMapPinsDocument,
  GetStoresDocument,
  type GetStoreMapPinsQuery,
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

export interface UseStoreLocatorDataOptions {
  state: ComputedRef<StoreLocatorState>
  graphqlFilter: ComputedRef<StoreFilterInput>
  showMap: ComputedRef<boolean>
}

export function useStoreLocatorData(options: UseStoreLocatorDataOptions) {
  const { state, graphqlFilter, showMap } = options
  const { execute } = useGraphqlClient()

  const detailStoreId = ref<string | null>(null)

  const storesQueryKey = computed(() =>
    JSON.stringify({
      filter: graphqlFilter.value,
      page: state.value.page,
      pageSize: state.value.pageSize,
      at: state.value.at,
    }),
  )

  const storesAsync = useAsyncData(
    () => `stores:${storesQueryKey.value}`,
    () =>
      execute(GetStoresDocument, {
        filter: graphqlFilter.value,
        page: state.value.page,
        pageSize: state.value.pageSize,
        at: state.value.at,
      }),
    { watch: [storesQueryKey] },
  )

  const {
    data: storesPayload,
    pending: storesPending,
    error: storesError,
    refresh: rawRefreshStores,
  } = storesAsync

  const mapPinsQueryKey = computed(() =>
    JSON.stringify({
      filter: graphqlFilter.value,
      at: state.value.at,
    }),
  )

  const { data: mapPinsPayload, refresh: refreshMapPins } = useAsyncData(
    () => `pins:${mapPinsQueryKey.value}`,
    async (): Promise<GetStoreMapPinsQuery> => {
      if (!showMap.value) {
        return { storeMapPins: [] }
      }
      return execute(GetStoreMapPinsDocument, {
        filter: graphqlFilter.value,
        at: state.value.at,
      })
    },
    {
      server: false,
      lazy: true,
      watch: [mapPinsQueryKey, showMap],
    },
  )

  // Reactive entity repository keyed by storeId, decoupled from ordered page result IDs
  const entityById = shallowRef<Map<string, StoreCardItem>>(new Map())
  const acceptedStoresPayload = shallowRef<GetStoresQuery | null>(storesPayload.value ?? null)
  const lastAcceptedSnapshot = ref<SnapshotGuardMetadata | null>(null)

  function seedEntities(items: readonly StoreCardItem[]) {
    const nextMap = new Map(entityById.value)
    for (const item of items) {
      nextMap.set(item.storeId, item)
    }
    entityById.value = nextMap
  }

  function recordSnapshot(payload: GetStoresQuery | null | undefined, requestKey: string) {
    if (!payload) return
    seedEntities(payload.stores.items)
    acceptedStoresPayload.value = payload
    const asOfMs = parseAtOverrideMs(payload.stores.asOf) ?? Date.now()
    lastAcceptedSnapshot.value = {
      requestKey,
      asOfMs,
      scheduleVersion: payload.stores.scheduleVersion,
    }
  }

  recordSnapshot(storesPayload.value, storesQueryKey.value)

  const atOverrideRef = computed(() => state.value.at)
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

  const coalescedRefresh = createCoalescedRefreshRunner(async () => {
    if (isFrozen.value || isOffline.value) return
    const expectedKey = storesQueryKey.value
    const token = ++activeRefreshToken
    try {
      const fresh = await execute(GetStoresDocument, {
        filter: graphqlFilter.value,
        page: state.value.page,
        pageSize: state.value.pageSize,
        at: state.value.at,
      })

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
        knownScheduleVersion: scheduleIndex.scheduleVersion.value,
        isFrozen: isFrozen.value,
      })

      if (!accepted) return

      recordSnapshot(fresh, expectedKey)
      scheduleIndex.ensureVersion(fresh.stores.scheduleVersion)
      if (showMap.value) {
        void refreshMapPins()
      }

      // If another boundary crossed while this refresh was in flight, schedule one follow-up
      const postOpenIds = scheduleIndex.computeOpenIdsAt(asOfMs)
      const currentOpenIds = scheduleIndex.openStoreIds.value
      if (
        state.value.openNow &&
        hasOpenMembershipChanged(postOpenIds, currentOpenIds)
      ) {
        void coalescedRefresh.trigger()
      }
    } catch {
      // Keep local statuses active; error surfaces only on user-initiated fetches
    }
  })

  function reconcileOpenNowMembership(options: { forceRefreshIfFiltered?: boolean } = {}) {
    if (!isMounted.value || isFrozen.value || isOffline.value) return

    if (scheduleIndex.hasError.value) {
      void coalescedRefresh.trigger()
      return
    }

    if (!state.value.openNow) return

    if (options.forceRefreshIfFiltered) {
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
      knownScheduleVersion: scheduleIndex.scheduleVersion.value,
      isFrozen: isFrozen.value,
    })

    if (!accepted) return

    recordSnapshot(incoming, expectedKey)
    syncFromSnapshotAsOf(incoming.stores.asOf)
    scheduleIndex.ensureVersion(incoming.stores.scheduleVersion)
  }

  watch(storesPayload, acceptIncomingPayload, { immediate: true })

  const ready = storesAsync.then(() => {
    acceptIncomingPayload(storesPayload.value)
  })

  watch(
    () => scheduleIndex.scheduleVersion.value,
    (nextVersion) => {
      if (nextVersion) {
        reconcileOpenNowMembership()
      }
    },
  )

  watch(storesQueryKey, () => {
    coalescedRefresh.reset()
  })

  onMounted(() => {
    const initialVersion = acceptedStoresPayload.value?.stores.scheduleVersion ?? null
    void scheduleIndex.loadIndex({ expectedVersion: initialVersion }).then(() => {
      reconcileOpenNowMembership()
    })
  })

  const storeConnection = computed(() => acceptedStoresPayload.value?.stores ?? null)
  const facets = computed(() => acceptedStoresPayload.value?.storeFilterFacets ?? null)

  const effectiveOpenNowCount = computed<number | undefined>(() => {
    if (isMounted.value && scheduleIndex.liveOpenNowCount.value !== null) {
      return scheduleIndex.liveOpenNowCount.value
    }
    return facets.value?.openNowCount
  })

  const stores = computed<StoreCardItem[]>(() => {
    const rawItems = storeConnection.value?.items ?? []
    const liveItems = rawItems.map((item) => {
      const entity = entityById.value.get(item.storeId) ?? item
      return isMounted.value ? applyLiveStatusToStore(entity, clockMs.value) : entity
    })

    if (isMounted.value && state.value.openNow) {
      return liveItems.filter((store) => store.openingStatus.isOpen)
    }

    return liveItems
  })

  const detailStore = computed<StoreCardItem | null>(() => {
    if (!detailStoreId.value) return null
    const entity = entityById.value.get(detailStoreId.value)
    if (!entity) return null
    return isMounted.value ? applyLiveStatusToStore(entity, clockMs.value) : entity
  })

  const mapPins = computed<StoreMapPinItem[]>(() => {
    const rawPins = mapPinsPayload.value?.storeMapPins ?? []
    if (!isMounted.value) return rawPins

    return applyLiveStatusToMapPins({
      pins: rawPins,
      nowMs: clockMs.value,
      openNowOnly: state.value.openNow,
      getHoursByStoreId: (storeId) =>
        scheduleIndex.getHoursByStoreId(storeId) ??
        entityById.value.get(storeId)?.openingHours ??
        null,
    })
  })

  const totalCount = computed(() => storeConnection.value?.totalCount ?? 0)
  const rangeFrom = computed(() =>
    totalCount.value === 0 ? 0 : (state.value.page - 1) * state.value.pageSize + 1,
  )
  const rangeTo = computed(() =>
    Math.min(totalCount.value, rangeFrom.value + stores.value.length - 1),
  )

  function openStoreDetails(store: StoreCardItem) {
    seedEntities([store])
    detailStoreId.value = store.storeId
  }

  async function openStoreDetailsById(storeId: string) {
    if (entityById.value.has(storeId)) {
      detailStoreId.value = storeId
      return
    }

    try {
      const result = await execute(GetStoreByIdDocument, {
        storeId,
        at: state.value.at,
      })
      if (result.store) {
        seedEntities([result.store])
        detailStoreId.value = result.store.storeId
      }
    } catch {
      // Fallback silently if store lookup fails
    }
  }

  function closeStoreDetails() {
    detailStoreId.value = null
  }

  function retry() {
    rawRefreshStores()
    if (showMap.value) {
      refreshMapPins()
    }
  }

  return {
    ready,
    storesQueryKey,
    storeConnection,
    facets,
    stores,
    storesPending,
    storesError,
    mapPins,
    detailStore,
    effectiveOpenNowCount,
    totalCount,
    rangeFrom,
    rangeTo,
    isOffline,
    openStoreDetails,
    openStoreDetailsById,
    closeStoreDetails,
    retry,
  }
}
