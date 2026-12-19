import { describe, expect, it } from 'vitest'
import {
  createCoalescedRefreshRunner,
  hasOpenMembershipChanged,
  shouldAcceptSearchSnapshot,
} from '../../app/utils/openNowReconciler'

describe('openNow membership reconciliation & snapshot guards', () => {
  it('detects membership change even when open count stays equal (one opens off-page, one closes)', () => {
    const before = new Set(['3126', '4702', '5001'])
    const afterSameCountDifferentMembers = new Set(['3126', '4702', '9001'])
    const afterIdentical = new Set(['3126', '4702', '5001'])

    expect(before.size).toBe(afterSameCountDifferentMembers.size)
    expect(hasOpenMembershipChanged(before, afterSameCountDifferentMembers)).toBe(true)
    expect(hasOpenMembershipChanged(before, afterIdentical)).toBe(false)
  })

  it('rejects responses for superseded query variables or older asOf timestamps', () => {
    const lastAccepted = {
      requestKey: '{"filter":{"openNow":true},"page":1,"pageSize":12,"at":null}',
      asOfMs: Date.parse('2026-01-12T20:00:00.000Z'),
      scheduleVersion: 'v1-version01',
    }

    // Superseded variables (user changed filter while request was in flight)
    expect(
      shouldAcceptSearchSnapshot({
        incoming: {
          requestKey: '{"filter":{"openNow":false},"page":1,"pageSize":12,"at":null}',
          asOfMs: Date.parse('2026-01-12T20:01:00.000Z'),
          scheduleVersion: 'v1-version01',
        },
        expectedRequestKey: lastAccepted.requestKey,
        lastAccepted,
        isFrozen: false,
      }),
    ).toBe(false)

    // Older slow response arriving after a newer snapshot (must not resurrect closed row)
    expect(
      shouldAcceptSearchSnapshot({
        incoming: {
          requestKey: lastAccepted.requestKey,
          asOfMs: Date.parse('2026-01-12T19:59:50.000Z'),
          scheduleVersion: 'v1-version01',
        },
        expectedRequestKey: lastAccepted.requestKey,
        lastAccepted,
        isFrozen: false,
      }),
    ).toBe(false)

    // Valid newer snapshot accepted
    expect(
      shouldAcceptSearchSnapshot({
        incoming: {
          requestKey: lastAccepted.requestKey,
          asOfMs: Date.parse('2026-01-12T20:01:00.000Z'),
          scheduleVersion: 'v1-version01',
        },
        expectedRequestKey: lastAccepted.requestKey,
        lastAccepted,
        isFrozen: false,
      }),
    ).toBe(true)
  })

  it('accepts forward backend scheduleVersion updates without freezing open tabs (CR-001)', () => {
    const lastAccepted = {
      requestKey: 'filter=A',
      asOfMs: Date.parse('2026-01-12T20:00:00.000Z'),
      scheduleVersion: 'v1-old-hash',
    }

    // New filter request returning a freshly deployed backend scheduleVersion
    expect(
      shouldAcceptSearchSnapshot({
        incoming: {
          requestKey: 'filter=B',
          asOfMs: Date.parse('2026-01-12T20:01:00.000Z'),
          scheduleVersion: 'v1-new-hash',
        },
        expectedRequestKey: 'filter=B',
        lastAccepted,
        isFrozen: false,
      }),
    ).toBe(true)

    // Same filter request with newer asOf and newly deployed scheduleVersion
    expect(
      shouldAcceptSearchSnapshot({
        incoming: {
          requestKey: 'filter=A',
          asOfMs: Date.parse('2026-01-12T20:01:00.000Z'),
          scheduleVersion: 'v1-new-hash',
        },
        expectedRequestKey: 'filter=A',
        lastAccepted,
        isFrozen: false,
      }),
    ).toBe(true)
  })

  it('coalesces simultaneous triggers so at most one refresh runs in flight plus one follow-up', async () => {
    let activeCount = 0
    let maxConcurrent = 0
    let runCount = 0
    const resolvers: Array<() => void> = []

    const runner = createCoalescedRefreshRunner(async () => {
      runCount += 1
      activeCount += 1
      maxConcurrent = Math.max(maxConcurrent, activeCount)
      await new Promise<void>((resolve) => {
        resolvers.push(resolve)
      })
      activeCount -= 1
    })

    // Fire 5 simultaneous boundary triggers
    const p1 = runner.trigger()
    runner.trigger()
    runner.trigger()
    runner.trigger()
    runner.trigger()

    expect(runCount).toBe(1)
    expect(maxConcurrent).toBe(1)

    // Complete first in-flight refresh -> triggers exactly 1 coalesced follow-up
    resolvers.shift()?.()
    await Promise.resolve()
    await Promise.resolve()
    expect(runCount).toBe(2)
    expect(maxConcurrent).toBe(1)

    // Complete follow-up -> settles cleanly
    resolvers.shift()?.()
    await p1
    expect(runCount).toBe(2)
    expect(runner.isInFlight()).toBe(false)
  })
})
