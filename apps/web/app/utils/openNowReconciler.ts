import { areStoreIdSetsEqual } from '@jumbo/opening-hours'

/**
 * Returns true if the set of open store IDs changed since the last accepted server snapshot.
 * Compares exact member IDs so an off-page opening paired with a closing (equal count) is still detected.
 */
export function hasOpenMembershipChanged(
  snapshotOpenIds: ReadonlySet<string> | null,
  currentOpenIds: ReadonlySet<string> | null,
): boolean {
  if (!snapshotOpenIds || !currentOpenIds) return false
  return !areStoreIdSetsEqual(snapshotOpenIds, currentOpenIds)
}

export interface SnapshotGuardMetadata {
  requestKey: string
  asOfMs: number
  scheduleVersion: string
}

/**
 * Determines whether an incoming search response should be accepted or discarded as stale.
 * Rejects responses for superseded query variables, older `asOf` timestamps for the same key,
 * or outdated schedule versions when a newer index version is already known.
 */
export function shouldAcceptSearchSnapshot(params: {
  incoming: SnapshotGuardMetadata
  expectedRequestKey: string
  lastAccepted: SnapshotGuardMetadata | null
  knownScheduleVersion: string | null
  isFrozen: boolean
}): boolean {
  if (params.incoming.requestKey !== params.expectedRequestKey) {
    return false
  }

  if (
    params.knownScheduleVersion &&
    params.incoming.scheduleVersion !== params.knownScheduleVersion &&
    params.lastAccepted &&
    params.lastAccepted.scheduleVersion === params.knownScheduleVersion
  ) {
    return false
  }

  if (
    !params.isFrozen &&
    params.lastAccepted &&
    params.lastAccepted.requestKey === params.incoming.requestKey &&
    params.incoming.asOfMs < params.lastAccepted.asOfMs
  ) {
    return false
  }

  return true
}

/**
 * Coalesces rapid/overlapping refresh requests so at most one refresh runs at a time.
 * If another trigger arrives while a refresh is in flight, executes exactly one follow-up
 * reconciliation after the current request settles.
 */
export function createCoalescedRefreshRunner(runRefresh: () => Promise<void>) {
  let inFlight = false
  let pendingFollowUp = false
  let currentPromise: Promise<void> | null = null

  async function executeLoop() {
    inFlight = true
    try {
      do {
        pendingFollowUp = false
        await runRefresh()
      } while (pendingFollowUp)
    } finally {
      inFlight = false
      currentPromise = null
    }
  }

  return {
    trigger(): Promise<void> {
      if (inFlight) {
        pendingFollowUp = true
        return currentPromise ?? Promise.resolve()
      }
      currentPromise = executeLoop()
      return currentPromise
    },
    isInFlight(): boolean {
      return inFlight
    },
    reset(): void {
      pendingFollowUp = false
    },
  }
}
