import { areStoreIdSetsEqual } from '@jumbo/opening-hours'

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

export function shouldAcceptSearchSnapshot(params: {
  incoming: SnapshotGuardMetadata
  expectedRequestKey: string
  lastAccepted: SnapshotGuardMetadata | null
  supersededVersions?: ReadonlySet<string>
  isFrozen: boolean
}): boolean {
  if (params.incoming.requestKey !== params.expectedRequestKey) {
    return false
  }

  if (
    params.supersededVersions &&
    params.lastAccepted &&
    params.incoming.scheduleVersion !== params.lastAccepted.scheduleVersion &&
    params.supersededVersions.has(params.incoming.scheduleVersion)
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
