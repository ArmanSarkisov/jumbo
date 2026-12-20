import { parseAtOverrideMs } from '@jumbo/opening-hours'
import type { ComputedRef, Ref } from 'vue'
import type { GetStoresQuery } from '~/graphql/generated/graphql'
import {
  createCoalescedRefreshRunner,
  hasOpenMembershipChanged,
  shouldAcceptSearchSnapshot,
  type SnapshotGuardMetadata,
} from '~/utils/openNowReconciler'

export interface UseLiveStoreReconciliationOptions {
  storesPayload: Ref<GetStoresQuery | null | undefined>
  storesQueryKey: ComputedRef<string>
  atOverride: ComputedRef<string | null>
  openNow: ComputedRef<boolean>
  fetchStores: (signal: AbortSignal) => Promise<GetStoresQuery>
  onStoresReconciled?: () => void
}

/**
 * Coordinates SSR-safe snapshot guarding, live minute-boundary ticks, lazy loading of the
 * compact 806-store schedule index, and coalesced background refreshes when `openNow` membership
 * changes while a tab stays open.
 */
export function useLiveStoreReconciliation(options: UseLiveStoreReconciliationOptions) {
  const {
    storesPayload,
    storesQueryKey,
    atOverride,
    openNow,
    fetchStores,
    onStoresReconciled,
  } = options

  const acceptedStoresPayload = shallowRef<GetStoresQuery | null>(storesPayload.value ?? null)
  const lastAcceptedSnapshot = ref<SnapshotGuardMetadata | null>(null)
  const initialAsOfIso = computed(() => acceptedStoresPayload.value?.stores.asOf ?? null)

  const { clockMs, isFrozen, isMounted, isOffline, syncFromSnapshotAsOf } =
    useLiveOpeningClock({
      atOverride,
      initialAsOfIso,
      onBoundaryTick: () => reconcileOpenNowMembership(),
      onVisibilityResume: () => handleResume(false),
      onOnlineReconnect: () => handleResume(true),
    })

  const scheduleIndex = useOpeningScheduleIndex(clockMs)

  let activeRefreshToken = 0
  let refreshAbortController: AbortController | null = null

  function tryAcceptSnapshot(
    payload: GetStoresQuery,
    incomingRequestKey: string,
  ): number | null {
    const asOfMs = parseAtOverrideMs(payload.stores.asOf) ?? clockMs.value
    const accepted = shouldAcceptSearchSnapshot({
      incoming: {
        requestKey: incomingRequestKey,
        asOfMs,
        scheduleVersion: payload.stores.scheduleVersion,
      },
      expectedRequestKey: storesQueryKey.value,
      lastAccepted: lastAcceptedSnapshot.value,
      isFrozen: isFrozen.value,
    })

    if (!accepted) return null

    acceptedStoresPayload.value = payload
    lastAcceptedSnapshot.value = {
      requestKey: incomingRequestKey,
      asOfMs,
      scheduleVersion: payload.stores.scheduleVersion,
    }
    scheduleIndex.ensureVersion(payload.stores.scheduleVersion)
    return asOfMs
  }

  function acceptIncomingPayload(incoming: GetStoresQuery | null | undefined) {
    if (!incoming) return
    const asOfMs = tryAcceptSnapshot(incoming, storesQueryKey.value)
    if (asOfMs === null) return
    syncFromSnapshotAsOf(incoming.stores.asOf)
  }

  const coalescedRefresh = createCoalescedRefreshRunner(async () => {
    if (isFrozen.value || isOffline.value) return
    const expectedKey = storesQueryKey.value
    const token = ++activeRefreshToken
    refreshAbortController?.abort()
    refreshAbortController = new AbortController()

    try {
      const fresh = await fetchStores(refreshAbortController.signal)
      if (token !== activeRefreshToken) return

      const asOfMs = tryAcceptSnapshot(fresh, expectedKey)
      if (asOfMs === null) return

      onStoresReconciled?.()

      const postOpenIds = scheduleIndex.computeOpenIdsAt(asOfMs)
      const currentOpenIds = scheduleIndex.openStoreIds.value
      if (openNow.value && hasOpenMembershipChanged(postOpenIds, currentOpenIds)) {
        void coalescedRefresh.trigger()
      }
    } catch {
      // Keep local statuses active; errors surface on user-initiated fetches
    }
  })

  function reconcileOpenNowMembership(opts: { forceRefreshIfFiltered?: boolean } = {}) {
    if (!isMounted.value || isFrozen.value || isOffline.value) return
    if (!openNow.value) return

    if (scheduleIndex.hasError.value || opts.forceRefreshIfFiltered) {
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

  function handleResume(forceRefreshIfFiltered: boolean) {
    scheduleIndex.checkExpiryOnResume()
    reconcileOpenNowMembership({ forceRefreshIfFiltered })
  }

  // Lazily load the 806-store schedule index only when `openNow` is active (CR-005)
  function ensureScheduleIndexLoaded() {
    if (!isMounted.value || !openNow.value) return
    const initialVersion = acceptedStoresPayload.value?.stores.scheduleVersion ?? null
    void scheduleIndex.loadIndex({ expectedVersion: initialVersion }).then(() => {
      reconcileOpenNowMembership()
    })
  }

  watch(storesPayload, acceptIncomingPayload, { immediate: true })

  watch(openNow, (isOpenNow) => {
    if (isOpenNow) {
      ensureScheduleIndexLoaded()
    }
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
    refreshAbortController?.abort()
    coalescedRefresh.reset()
  })

  onMounted(() => {
    ensureScheduleIndexLoaded()
  })

  onBeforeUnmount(() => {
    refreshAbortController?.abort()
  })

  const storeConnection = computed(() => acceptedStoresPayload.value?.stores ?? null)

  function syncLatestSnapshot() {
    acceptIncomingPayload(storesPayload.value)
  }

  return {
    storeConnection,
    clockMs,
    isMounted,
    isOffline,
    liveOpenNowCount: scheduleIndex.liveOpenNowCount,
    getHoursByStoreId: scheduleIndex.getHoursByStoreId,
    syncLatestSnapshot,
  }
}
