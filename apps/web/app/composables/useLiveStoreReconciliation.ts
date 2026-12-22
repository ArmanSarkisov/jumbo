import { areStoreIdSetsEqual, parseAtOverrideMs } from '@jumbo/opening-hours'
import type { ComputedRef, Ref } from 'vue'
import type { ServerTimeObservation } from '~/composables/useOpeningScheduleIndex'
import type { GetStoresQuery } from '~/graphql/generated/graphql'
import { estimateServerClockOffsetMs } from '~/utils/liveClock'
import {
  createCoalescedRefreshRunner,
  hasOpenMembershipChanged,
  shouldAcceptSearchSnapshot,
  type SnapshotGuardMetadata,
} from '~/utils/openNowReconciler'

const MAX_REFRESH_ATTEMPTS_PER_TRANSITION = 2
const DEFAULT_DISAGREEMENT_RETRY_DELAY_MS = 2_500

export interface KeyedStoresPayload {
  requestKey: string
  payload: GetStoresQuery
  observedServerTime?: ServerTimeObservation | null
}

interface TransitionBudget {
  requestKey: string
  snapshotAsOfMs: number
  targetOpenIds: ReadonlySet<string>
  attempts: number
}

export interface UseLiveStoreReconciliationOptions {
  storesPayload: Ref<KeyedStoresPayload | null | undefined>
  storesQueryKey: ComputedRef<string>
  atOverride: ComputedRef<string | null>
  openNow: ComputedRef<boolean>
  fetchStores: (signal: AbortSignal) => Promise<KeyedStoresPayload>
  onStoresReconciled?: () => void
  retryDelayMs?: number
}

export function useLiveStoreReconciliation(options: UseLiveStoreReconciliationOptions) {
  const {
    storesPayload,
    storesQueryKey,
    atOverride,
    openNow,
    fetchStores,
    onStoresReconciled,
    retryDelayMs = DEFAULT_DISAGREEMENT_RETRY_DELAY_MS,
  } = options

  const acceptedStoresPayload = shallowRef<GetStoresQuery | null>(
    storesPayload.value?.payload ?? null,
  )
  const lastAcceptedSnapshot = ref<SnapshotGuardMetadata | null>(null)
  const supersededVersions = new Set<string>()
  const initialAsOfIso = computed(() => acceptedStoresPayload.value?.stores.asOf ?? null)

  let lastObservedServerMs: number | null = null
  let activeRefreshToken = 0
  let refreshAbortController: AbortController | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let transitionBudget: TransitionBudget | null = null

  const { clockMs, isFrozen, isMounted, isOffline, syncFromSnapshotAsOf, setOffsetMs } =
    useLiveOpeningClock({
      atOverride,
      initialAsOfIso,
      onBoundaryTick: () => reconcileOpenNowMembership(),
      onVisibilityResume: () => handleResume(false),
      onOnlineReconnect: () => handleResume(true),
    })

  function observeServerTime(sample: ServerTimeObservation | null | undefined) {
    if (!sample || isFrozen.value) return
    const serverMs = Date.parse(sample.serverTimeIso)
    if (!Number.isFinite(serverMs)) return

    const offsetMs = estimateServerClockOffsetMs(
      sample.requestStartMs,
      sample.requestEndMs,
      sample.serverTimeIso,
    )
    if (offsetMs === null) return

    // Ignore non-advancing server timestamps so offset correction cannot pull the client clock backward in a loop.
    if (lastObservedServerMs !== null && serverMs <= lastObservedServerMs) {
      return
    }

    lastObservedServerMs = serverMs
    setOffsetMs(offsetMs)
  }

  const scheduleIndex = useOpeningScheduleIndex(clockMs, {
    onServerTime: observeServerTime,
  })

  function clearDisagreementRetryTimer() {
    if (!retryTimer) return
    clearTimeout(retryTimer)
    retryTimer = null
  }

  function cancelPendingReconciliation() {
    activeRefreshToken += 1
    refreshAbortController?.abort()
    refreshAbortController = null
    clearDisagreementRetryTimer()
    coalescedRefresh.reset()
    transitionBudget = null
  }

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
      supersededVersions,
      isFrozen: isFrozen.value,
    })

    if (!accepted) return null

    const previousVersion = lastAcceptedSnapshot.value?.scheduleVersion
    if (previousVersion && previousVersion !== payload.stores.scheduleVersion) {
      supersededVersions.add(previousVersion)
    }

    acceptedStoresPayload.value = payload
    lastAcceptedSnapshot.value = {
      requestKey: incomingRequestKey,
      asOfMs,
      scheduleVersion: payload.stores.scheduleVersion,
    }
    if (!isFrozen.value) {
      scheduleIndex.ensureVersion(payload.stores.scheduleVersion)
    }
    return asOfMs
  }

  function acceptIncomingPayload(incoming: KeyedStoresPayload | null | undefined) {
    if (!incoming) return
    const asOfMs = tryAcceptSnapshot(incoming.payload, incoming.requestKey)
    if (asOfMs === null) return
    syncFromSnapshotAsOf(incoming.payload.stores.asOf)
    observeServerTime(incoming.observedServerTime)
  }

  function canStartTransitionAttempt(
    requestKey: string,
    snapshotAsOfMs: number,
    targetOpenIds: ReadonlySet<string>,
  ): boolean {
    if (
      transitionBudget &&
      transitionBudget.requestKey === requestKey &&
      transitionBudget.snapshotAsOfMs === snapshotAsOfMs &&
      areStoreIdSetsEqual(transitionBudget.targetOpenIds, targetOpenIds)
    ) {
      if (transitionBudget.attempts >= MAX_REFRESH_ATTEMPTS_PER_TRANSITION) {
        return false
      }
      transitionBudget.attempts += 1
      return true
    }

    transitionBudget = {
      requestKey,
      snapshotAsOfMs,
      targetOpenIds: new Set(targetOpenIds),
      attempts: 1,
    }
    return true
  }

  function scheduleBoundedRetry(expectedKey: string) {
    clearDisagreementRetryTimer()
    if (
      !import.meta.client ||
      !isMounted.value ||
      isFrozen.value ||
      isOffline.value ||
      !openNow.value ||
      storesQueryKey.value !== expectedKey
    ) {
      return
    }
    if (!transitionBudget || transitionBudget.attempts >= MAX_REFRESH_ATTEMPTS_PER_TRANSITION) {
      return
    }

    retryTimer = setTimeout(() => {
      retryTimer = null
      if (
        !isMounted.value ||
        isFrozen.value ||
        isOffline.value ||
        !openNow.value ||
        storesQueryKey.value !== expectedKey
      ) {
        return
      }
      reconcileOpenNowMembership()
    }, retryDelayMs)
  }

  const coalescedRefresh = createCoalescedRefreshRunner(async () => {
    if (isFrozen.value || isOffline.value || !openNow.value) return
    const expectedKey = storesQueryKey.value
    const token = ++activeRefreshToken
    refreshAbortController?.abort()
    refreshAbortController = new AbortController()
    const { signal } = refreshAbortController

    try {
      const fresh = await fetchStores(signal)
      if (
        signal.aborted ||
        token !== activeRefreshToken ||
        isFrozen.value ||
        isOffline.value ||
        storesQueryKey.value !== expectedKey
      ) {
        return
      }

      const previousSnapshot = lastAcceptedSnapshot.value
      const asOfMs = tryAcceptSnapshot(fresh.payload, fresh.requestKey)
      if (asOfMs === null) return

      observeServerTime(fresh.observedServerTime)

      const snapshotAdvanced =
        !previousSnapshot ||
        previousSnapshot.requestKey !== expectedKey ||
        asOfMs > previousSnapshot.asOfMs ||
        fresh.payload.stores.scheduleVersion !== previousSnapshot.scheduleVersion

      if (snapshotAdvanced) {
        onStoresReconciled?.()
      }

      const postOpenIds = scheduleIndex.computeOpenIdsAt(asOfMs)
      const currentOpenIds = scheduleIndex.openStoreIds.value
      if (openNow.value && hasOpenMembershipChanged(postOpenIds, currentOpenIds)) {
        scheduleBoundedRetry(expectedKey)
      } else if (snapshotAdvanced) {
        transitionBudget = null
        clearDisagreementRetryTimer()
      } else {
        clearDisagreementRetryTimer()
      }
    } catch {
      return
    }
  })

  function reconcileOpenNowMembership(opts: { forceRefreshIfFiltered?: boolean } = {}) {
    if (!isMounted.value || isFrozen.value || isOffline.value) return
    if (!openNow.value) return

    if (scheduleIndex.hasError.value || opts.forceRefreshIfFiltered) {
      clearDisagreementRetryTimer()
      void coalescedRefresh.trigger()
      return
    }

    const snapshot = lastAcceptedSnapshot.value
    if (!snapshot) return

    const snapshotOpenIds = scheduleIndex.computeOpenIdsAt(snapshot.asOfMs)
    const currentOpenIds = scheduleIndex.openStoreIds.value
    if (!hasOpenMembershipChanged(snapshotOpenIds, currentOpenIds) || !currentOpenIds) {
      if (transitionBudget && transitionBudget.snapshotAsOfMs !== snapshot.asOfMs) {
        transitionBudget = null
      }
      clearDisagreementRetryTimer()
      return
    }

    if (!canStartTransitionAttempt(storesQueryKey.value, snapshot.asOfMs, currentOpenIds)) {
      return
    }

    clearDisagreementRetryTimer()
    void coalescedRefresh.trigger()
  }

  function handleResume(forceRefreshIfFiltered: boolean) {
    if (isFrozen.value || isOffline.value) return
    transitionBudget = null
    clearDisagreementRetryTimer()
    scheduleIndex.checkExpiryOnResume()
    reconcileOpenNowMembership({ forceRefreshIfFiltered })
  }

  function ensureScheduleIndexLoaded(opts: { force?: boolean } = {}) {
    if (!isMounted.value || isFrozen.value || isOffline.value) return
    const initialVersion = acceptedStoresPayload.value?.stores.scheduleVersion ?? null
    void scheduleIndex
      .loadIndex({ expectedVersion: initialVersion, force: opts.force })
      .then(() => {
        reconcileOpenNowMembership()
      })
  }

  function rekeyAcceptedSnapshot(canonicalRequestKey: string) {
    if (!lastAcceptedSnapshot.value) return
    lastAcceptedSnapshot.value = {
      ...lastAcceptedSnapshot.value,
      requestKey: canonicalRequestKey,
    }
    if (transitionBudget) {
      transitionBudget = {
        ...transitionBudget,
        requestKey: canonicalRequestKey,
      }
    }
  }

  watch(storesPayload, acceptIncomingPayload, { immediate: true, flush: 'sync' })

  watch(openNow, (isOpenNow) => {
    if (!isOpenNow) {
      cancelPendingReconciliation()
      return
    }
    ensureScheduleIndexLoaded()
  })

  watch(
    () => scheduleIndex.scheduleRevision.value,
    (nextRevision) => {
      if (nextRevision > 0) {
        reconcileOpenNowMembership()
      }
    },
  )

  watch(storesQueryKey, () => {
    cancelPendingReconciliation()
  })

  watch(isFrozen, (frozen) => {
    if (frozen) {
      cancelPendingReconciliation()
      scheduleIndex.cancelPendingLoad()
    } else if (isMounted.value) {
      lastObservedServerMs = null
      ensureScheduleIndexLoaded()
    }
  })

  watch(isOffline, (offline) => {
    if (offline) {
      cancelPendingReconciliation()
      scheduleIndex.cancelPendingLoad()
    }
  })

  onMounted(() => {
    ensureScheduleIndexLoaded()
  })

  onBeforeUnmount(() => {
    cancelPendingReconciliation()
  })

  const storeConnection = computed(() => acceptedStoresPayload.value?.stores ?? null)
  const acceptedRequestKey = computed(() => lastAcceptedSnapshot.value?.requestKey ?? null)

  return {
    storeConnection,
    acceptedRequestKey,
    clockMs,
    isFrozen,
    isMounted,
    isOffline,
    liveOpenNowCount: scheduleIndex.liveOpenNowCount,
    scheduleRevision: scheduleIndex.scheduleRevision,
    scheduleIndexHasError: scheduleIndex.hasError,
    getHoursByStoreId: scheduleIndex.getHoursByStoreId,
    reloadScheduleIndex: () => ensureScheduleIndexLoaded({ force: true }),
    rekeyAcceptedSnapshot,
  }
}
