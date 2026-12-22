import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  calculateOpeningStatus,
  createOpeningStatusEvaluator,
  normalizeWeeklyOpeningHours,
  type WeeklyOpeningHoursInput,
} from '@jumbo/opening-hours'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, readonly, ref, shallowRef, watch } from 'vue'
import { useLiveOpeningClock } from '../../app/composables/useLiveOpeningClock'
import {
  useLiveStoreReconciliation,
  type KeyedStoresPayload,
} from '../../app/composables/useLiveStoreReconciliation'
import { useOpeningScheduleIndex } from '../../app/composables/useOpeningScheduleIndex'
import { useStoreDetailModal } from '../../app/composables/useStoreDetailModal'
import type {
  GetStoreOpeningIndexQuery,
  GetStoresQuery,
} from '../../app/graphql/generated/graphql'
import {
  applyLiveStatusToStore,
  deriveLiveMapPinsState,
  type LiveMapPinsCache,
  type StoreCardItem,
  type StoreMapPinItem,
} from '../../app/utils/liveStoreStatus'

interface RawDatasetStore {
  storeId: string
  complexNumber: string
  name: string
  websiteURL?: string | null
  location?: {
    city?: string
    street?: string
    houseNumber?: string
    postalCode?: string
    countryCode?: string
    latitude?: string | number | null
    longitude?: string | number | null
  }
  openingHours?: Record<string, { opensAt?: string; closesAt?: string }>
}

const datasetPath = resolve(__dirname, '../../../stores-subgraph/data/jumbo-store-data.json')
const rawDataset = JSON.parse(readFileSync(datasetPath, 'utf8')) as {
  stores: RawDatasetStore[]
}

function toGraphqlHours(
  raw: RawDatasetStore['openingHours'],
): GetStoreOpeningIndexQuery['storeOpeningIndex']['entries'][number]['openingHours'] {
  const norm = normalizeWeeklyOpeningHours((raw ?? {}) as WeeklyOpeningHoursInput)
  const mapDay = (d: (typeof norm)[keyof typeof norm]) =>
    d ? { opensAt: d.opensAt, closesAt: d.closesAt } : null
  return {
    monday: mapDay(norm.monday),
    tuesday: mapDay(norm.tuesday),
    wednesday: mapDay(norm.wednesday),
    thursday: mapDay(norm.thursday),
    friday: mapDay(norm.friday),
    saturday: mapDay(norm.saturday),
    sunday: mapDay(norm.sunday),
  }
}

const allIndexEntries = rawDataset.stores.map((s) => ({
  storeId: String(s.storeId),
  openingHours: toGraphqlHours(s.openingHours),
}))

const storesWithCoords = rawDataset.stores.filter((s) => {
  const lat = Number(s.location?.latitude)
  const lng = Number(s.location?.longitude)
  return Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)
})

function buildPinsAt(timestampMs: number): StoreMapPinItem[] {
  const evaluator = createOpeningStatusEvaluator(timestampMs)
  return storesWithCoords.map((s) => {
    const hours = toGraphqlHours(s.openingHours)
    const status = evaluator.evaluate(hours)
    return {
      storeId: String(s.storeId),
      name: s.name,
      displayCity: s.location?.city ?? '',
      formattedAddress: `${s.location?.street ?? ''} ${s.location?.houseNumber ?? ''}`.trim(),
      locationType: 'SUPERMARKET',
      latitude: Number(s.location?.latitude),
      longitude: Number(s.location?.longitude),
      isOpen: status.isOpen,
      hasOpeningHours: status.hasOpeningHours,
      closesAt: status.closesAt,
      closesAtInstant: status.closesAtInstant,
      nextOpening: status.nextOpening
        ? {
            relation: status.nextOpening.relation,
            dayOfWeek: status.nextOpening.dayOfWeek,
            opensAt: status.nextOpening.opensAt,
            daysAhead: status.nextOpening.daysAhead,
            instant: status.nextOpening.instant,
          }
        : null,
    }
  })
}

function buildStoreCard(raw: RawDatasetStore, timestampMs: number): StoreCardItem {
  const hours = toGraphqlHours(raw.openingHours)
  const status = calculateOpeningStatus(hours, timestampMs)
  return {
    storeId: String(raw.storeId),
    complexNumber: String(raw.complexNumber ?? ''),
    name: raw.name,
    websiteUrl: raw.websiteURL ?? null,
    address: {
      street: raw.location?.street ?? '',
      houseNumber: raw.location?.houseNumber ?? '',
      postalCode: raw.location?.postalCode ?? '',
      formattedPostalCode: raw.location?.postalCode ?? '',
      city: raw.location?.city ?? '',
      displayCity: raw.location?.city ?? '',
      state: null,
      countryCode: raw.location?.countryCode ?? 'NL',
      formattedStreet: raw.location?.street ?? '',
      formattedAddress: `${raw.location?.street ?? ''}, ${raw.location?.city ?? ''}`,
    },
    coordinates: null,
    facilities: {
      locationType: 'SUPERMARKET',
      parking: 'FREE',
      pickUpType: 'NONE',
      selfScan: false,
      selfCheckout: false,
      wifi: false,
      flowers: false,
      liquorService: false,
      pharmacy: false,
      postOffice: false,
      photoService: false,
      dryCleaning: false,
      kitchen: false,
      cookingStudio: false,
    },
    commerce: {
      inStore: { available: true },
      homeDelivery: { available: false },
      collection: { available: false },
    },
    openingHours: hours,
    openingStatus: {
      isOpen: status.isOpen,
      hasOpeningHours: status.hasOpeningHours,
      todayDay: status.todayDay,
      closesAt: status.closesAt,
      closesAtInstant: status.closesAtInstant,
      nextOpening: status.nextOpening
        ? {
            relation: status.nextOpening.relation,
            dayOfWeek: status.nextOpening.dayOfWeek,
            opensAt: status.nextOpening.opensAt,
            daysAhead: status.nextOpening.daysAhead,
            instant: status.nextOpening.instant,
          }
        : null,
    },
  }
}

function buildStoresPayload(
  timestampMs: number,
  opts: {
    openNow?: boolean
    page?: number
    pageSize?: number
    scheduleVersion?: string
  } = {},
): GetStoresQuery {
  const { openNow = false, page = 1, pageSize = 12, scheduleVersion = 'v1-test' } = opts
  const evaluator = createOpeningStatusEvaluator(timestampMs)
  const matching = openNow
    ? rawDataset.stores.filter((s) => evaluator.isOpen(toGraphqlHours(s.openingHours)))
    : rawDataset.stores
  const totalCount = matching.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  const clampedPage = Math.min(totalPages, Math.max(1, page))
  const start = (clampedPage - 1) * pageSize
  const items = matching.slice(start, start + pageSize).map((s) => buildStoreCard(s, timestampMs))

  return {
    stores: {
      asOf: new Date(timestampMs).toISOString(),
      scheduleVersion,
      totalCount,
      page: clampedPage,
      pageSize,
      totalPages,
      hasNextPage: clampedPage < totalPages,
      hasPreviousPage: clampedPage > 1,
      items,
    },
  }
}

interface HarnessBrowserEnv {
  setHidden: (hidden: boolean) => void
  setOnline: (online: boolean) => void
  dispatchVisibilityChange: () => void
  dispatchOnline: () => void
  dispatchOffline: () => void
  sessionStore: Map<string, string>
}

function createHarness() {
  const mountedCallbacks: Array<() => void> = []
  const unmountCallbacks: Array<() => void> = []
  const stateMap = new Map<string, ReturnType<typeof ref>>()
  const windowListeners = new Map<string, Set<EventListener>>()
  const documentListeners = new Map<string, Set<EventListener>>()
  const sessionStore = new Map<string, string>()

  let visibilityState: 'visible' | 'hidden' = 'visible'
  let isOnline = true

  const windowStub = {
    sessionStorage: {
      getItem: (key: string) => sessionStore.get(key) ?? null,
      setItem: (key: string, value: string) => {
        sessionStore.set(key, value)
      },
      removeItem: (key: string) => {
        sessionStore.delete(key)
      },
      clear: () => {
        sessionStore.clear()
      },
    },
    addEventListener: (type: string, fn: EventListener) => {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set())
      windowListeners.get(type)!.add(fn)
    },
    removeEventListener: (type: string, fn: EventListener) => {
      windowListeners.get(type)?.delete(fn)
    },
  }

  const documentStub = {
    get visibilityState() {
      return visibilityState
    },
    addEventListener: (type: string, fn: EventListener) => {
      if (!documentListeners.has(type)) documentListeners.set(type, new Set())
      documentListeners.get(type)!.add(fn)
    },
    removeEventListener: (type: string, fn: EventListener) => {
      documentListeners.get(type)?.delete(fn)
    },
  }

  const navigatorStub = {
    get onLine() {
      return isOnline
    },
  }

  vi.stubGlobal('ref', ref)
  vi.stubGlobal('shallowRef', shallowRef)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('readonly', readonly)
  vi.stubGlobal('nextTick', nextTick)
  vi.stubGlobal('onMounted', (cb: () => void) => {
    mountedCallbacks.push(cb)
  })
  vi.stubGlobal('onBeforeUnmount', (cb: () => void) => {
    unmountCallbacks.push(cb)
  })
  vi.stubGlobal('useState', <T,>(key: string, init: () => T) => {
    if (!stateMap.has(key)) {
      stateMap.set(key, ref(init()))
    }
    return stateMap.get(key)!
  })
  vi.stubGlobal('useLiveOpeningClock', useLiveOpeningClock)
  vi.stubGlobal('useOpeningScheduleIndex', useOpeningScheduleIndex)
  vi.stubGlobal('window', windowStub)
  vi.stubGlobal('document', documentStub)
  vi.stubGlobal('navigator', navigatorStub)

  const browser: HarnessBrowserEnv = {
    setHidden(hidden: boolean) {
      visibilityState = hidden ? 'hidden' : 'visible'
    },
    setOnline(online: boolean) {
      isOnline = online
    },
    dispatchVisibilityChange() {
      for (const fn of documentListeners.get('visibilitychange') ?? []) {
        fn(new Event('visibilitychange'))
      }
    },
    dispatchOnline() {
      isOnline = true
      for (const fn of windowListeners.get('online') ?? []) {
        fn(new Event('online'))
      }
    },
    dispatchOffline() {
      isOnline = false
      for (const fn of windowListeners.get('offline') ?? []) {
        fn(new Event('offline'))
      }
    },
    sessionStore,
  }

  return {
    browser,
    mount() {
      while (mountedCallbacks.length > 0) {
        mountedCallbacks.shift()?.()
      }
    },
    unmount() {
      while (unmountCallbacks.length > 0) {
        unmountCallbacks.shift()?.()
      }
    },
  }
}

async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
  await Promise.resolve()
}

describe('live store reconciliation & schedule index integration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('keeps all 790 pins, off-page store 4699, and global count (562 -> 156) consistent with Open now OFF and zero GetStores requests', async () => {
    const startMs = Date.parse('2026-01-12T19:59:58.000Z') // Mon 20:59:58 CET
    vi.setSystemTime(startMs)

    const harness = createHarness()
    let indexCalls = 0
    let getStoresCalls = 0

    vi.stubGlobal('useGraphqlClient', () => ({
      execute: async () => {
        indexCalls += 1
        return {
          storeOpeningIndex: {
            scheduleVersion: 'v1-test',
            serverTime: new Date(Date.now()).toISOString(),
            entries: allIndexEntries,
          },
        }
      },
    }))

    const scope = effectScope()
    const queryKey = ref('{"filter":{},"page":1,"pageSize":12,"at":null}')
    const atOverride = ref<string | null>(null)
    const openNow = ref(false)
    const storesPayload = shallowRef<KeyedStoresPayload | null>({
      requestKey: queryKey.value,
      payload: buildStoresPayload(startMs),
      observedServerTime: null,
    })
    const rawPins = shallowRef<StoreMapPinItem[]>(buildPinsAt(startMs))

    const result = scope.run(() => {
      const recon = useLiveStoreReconciliation({
        storesPayload,
        storesQueryKey: computed(() => queryKey.value),
        atOverride: computed(() => atOverride.value),
        openNow: computed(() => openNow.value),
        fetchStores: async () => {
          getStoresCalls += 1
          return {
            requestKey: queryKey.value,
            payload: buildStoresPayload(Date.now()),
          }
        },
      })

      const mapPinsState = computed<LiveMapPinsCache>((previous) =>
        deriveLiveMapPinsState({
          rawPins: rawPins.value,
          isMounted: recon.isMounted.value,
          nowMs: recon.clockMs.value,
          openNowOnly: openNow.value,
          scheduleKey: String(recon.scheduleRevision.value),
          previous,
          getHoursByStoreId: recon.getHoursByStoreId,
        }),
      )

      return { recon, mapPinsState }
    })!

    // Before mount: server snapshot is preserved unchanged (no index load yet)
    expect(indexCalls).toBe(0)
    expect(result.recon.liveOpenNowCount.value).toBeNull()

    // Mount in live mode with Open now OFF -> loads index once independently of openNow
    harness.mount()
    await flushMicrotasks()

    expect(indexCalls).toBe(1)
    expect(result.recon.liveOpenNowCount.value).toBe(562)
    expect(result.mapPinsState.value.pins).toHaveLength(790)

    const page1Ids = new Set(
      (result.recon.storeConnection.value?.items ?? []).map((item) => item.storeId),
    )
    expect(page1Ids.has('4699')).toBe(false)

    const pin4699Before = result.mapPinsState.value.pins.find((p) => p.storeId === '4699')
    expect(pin4699Before?.isOpen).toBe(true)
    expect(pin4699Before?.closesAt).toBe('21:00')

    // Advance 2 seconds to 21:00:00 CET (20:00:00Z)
    await vi.advanceTimersByTimeAsync(2_000)
    await flushMicrotasks()

    expect(result.recon.liveOpenNowCount.value).toBe(156)
    expect(getStoresCalls).toBe(0)

    // Verify all 790 pins have 0 incorrect statuses against the authoritative evaluator
    const expectedAt21 = createOpeningStatusEvaluator(Date.parse('2026-01-12T20:00:00.000Z'))
    let incorrectPinCount = 0
    for (const pin of result.mapPinsState.value.pins) {
      const hours = result.recon.getHoursByStoreId(pin.storeId)!
      const expected = expectedAt21.evaluate(hours)
      if (
        pin.isOpen !== expected.isOpen ||
        pin.closesAt !== expected.closesAt ||
        pin.nextOpening?.relation !== (expected.nextOpening?.relation ?? undefined)
      ) {
        incorrectPinCount += 1
      }
    }
    expect(incorrectPinCount).toBe(0)

    const pin4699After = result.mapPinsState.value.pins.find((p) => p.storeId === '4699')
    expect(pin4699After?.isOpen).toBe(false)
    expect(pin4699After?.nextOpening?.relation).toBe('TOMORROW')
    expect(pin4699After?.nextOpening?.opensAt).toBe('08:00')

    // Advance across Amsterdam midnight to Tuesday 00:00:00 CET (23:00:00Z)
    await vi.advanceTimersByTimeAsync(3 * 60 * 60 * 1_000)
    await flushMicrotasks()

    const pin4699Midnight = result.mapPinsState.value.pins.find((p) => p.storeId === '4699')
    expect(pin4699Midnight?.isOpen).toBe(false)
    expect(pin4699Midnight?.nextOpening?.relation).toBe('TODAY')
    expect(pin4699Midnight?.nextOpening?.opensAt).toBe('08:00')
    expect(getStoresCalls).toBe(0)

    harness.unmount()
    scope.stop()
  })

  it('bounds refreshes on permanently fixed server (<= 2 GetStores, 0 redundant map pin refreshes) and recovers on resume', async () => {
    const startMs = Date.parse('2026-01-12T19:59:58.000Z')
    let serverNowMs = startMs
    vi.setSystemTime(startMs)

    const harness = createHarness()
    let getStoresCalls = 0
    let mapPinRefreshes = 0

    vi.stubGlobal('useGraphqlClient', () => ({
      execute: async () => ({
        storeOpeningIndex: {
          scheduleVersion: 'v1-test',
          serverTime: new Date(serverNowMs).toISOString(),
          entries: allIndexEntries,
        },
      }),
    }))

    const scope = effectScope()
    const queryKey = ref('{"filter":{"openNow":true},"page":1,"pageSize":12,"at":null}')
    const atOverride = ref<string | null>(null)
    const openNow = ref(true)
    const storesPayload = shallowRef<KeyedStoresPayload | null>({
      requestKey: queryKey.value,
      payload: buildStoresPayload(serverNowMs, { openNow: true }),
      observedServerTime: null,
    })

    const recon = scope.run(() =>
      useLiveStoreReconciliation({
        storesPayload,
        storesQueryKey: computed(() => queryKey.value),
        atOverride: computed(() => atOverride.value),
        openNow: computed(() => openNow.value),
        retryDelayMs: 2_500,
        fetchStores: async () => {
          getStoresCalls += 1
          const t0 = Date.now()
          const payload = buildStoresPayload(serverNowMs, { openNow: true })
          return {
            requestKey: queryKey.value,
            payload,
            observedServerTime: {
              requestStartMs: t0,
              requestEndMs: Date.now(),
              serverTimeIso: payload.stores.asOf,
            },
          }
        },
        onStoresReconciled: () => {
          mapPinRefreshes += 1
        },
      }),
    )!

    harness.mount()
    await flushMicrotasks()
    expect(recon.liveOpenNowCount.value).toBe(562)

    // Advance browser 2 seconds to 20:00:00Z while server remains FIXED at 19:59:58Z
    await vi.advanceTimersByTimeAsync(2_000)
    await flushMicrotasks()
    expect(getStoresCalls).toBe(1)
    expect(mapPinRefreshes).toBe(0) // server asOf did not advance

    // Advance past delayed retry (2.5s) -> exactly 1 delayed retry fires, still fixed -> STOPS
    await vi.advanceTimersByTimeAsync(2_500)
    await flushMicrotasks()
    expect(getStoresCalls).toBe(2)
    expect(mapPinRefreshes).toBe(0)

    // Advance 5 more quiet minutes -> zero additional retries!
    await vi.advanceTimersByTimeAsync(5 * 60 * 1_000)
    await flushMicrotasks()
    expect(getStoresCalls).toBe(2)
    expect(mapPinRefreshes).toBe(0)

    // Server clock recovers to match current time; user returns from hidden tab -> reconciles once!
    serverNowMs = Date.now()
    harness.browser.setHidden(true)
    harness.browser.dispatchVisibilityChange()
    harness.browser.setHidden(false)
    harness.browser.dispatchVisibilityChange()
    await flushMicrotasks()

    expect(getStoresCalls).toBe(3)
    expect(mapPinRefreshes).toBe(1)
    expect(recon.storeConnection.value?.totalCount).toBe(156)

    harness.unmount()
    scope.stop()
  })

  it('corrects fast and slow client clock skew from GetStoreOpeningIndex serverTime for a single aligned refresh', async () => {
    for (const skewMs of [2_000, -2_000]) {
      const serverStartMs = Date.parse('2026-01-12T19:59:56.000Z')
      const clientStartMs = serverStartMs + skewMs
      vi.setSystemTime(clientStartMs)

      const harness = createHarness()
      let getStoresCalls = 0
      let mapPinRefreshes = 0
      const currentServerMs = () => Date.now() - skewMs

      vi.stubGlobal('useGraphqlClient', () => ({
        execute: async () => ({
          storeOpeningIndex: {
            scheduleVersion: 'v1-test',
            serverTime: new Date(currentServerMs()).toISOString(),
            entries: allIndexEntries,
          },
        }),
      }))

      const scope = effectScope()
      const queryKey = ref('{"filter":{"openNow":true},"page":1,"pageSize":12,"at":null}')
      const atOverride = ref<string | null>(null)
      const openNow = ref(true)
      const storesPayload = shallowRef<KeyedStoresPayload | null>({
        requestKey: queryKey.value,
        payload: buildStoresPayload(serverStartMs, { openNow: true }),
        observedServerTime: null,
      })

      const recon = scope.run(() =>
        useLiveStoreReconciliation({
          storesPayload,
          storesQueryKey: computed(() => queryKey.value),
          atOverride: computed(() => atOverride.value),
          openNow: computed(() => openNow.value),
          fetchStores: async () => {
            getStoresCalls += 1
            const t0 = Date.now()
            const sNow = currentServerMs()
            const payload = buildStoresPayload(sNow, { openNow: true })
            return {
              requestKey: queryKey.value,
              payload,
              observedServerTime: {
                requestStartMs: t0,
                requestEndMs: Date.now(),
                serverTimeIso: payload.stores.asOf,
              },
            }
          },
          onStoresReconciled: () => {
            mapPinRefreshes += 1
          },
        }),
      )!

      harness.mount()
      await flushMicrotasks()

      // Effective clock should align with serverStartMs regardless of +/- 2s client skew
      expect(recon.clockMs.value).toBe(serverStartMs)
      expect(getStoresCalls).toBe(0)

      // Advance 4 seconds -> server reaches 20:00:00Z -> exactly 1 aligned refresh
      await vi.advanceTimersByTimeAsync(4_000)
      await flushMicrotasks()

      expect(getStoresCalls).toBe(1)
      expect(mapPinRefreshes).toBe(1)
      expect(recon.storeConnection.value?.totalCount).toBe(156)

      harness.unmount()
      scope.stop()
      vi.unstubAllGlobals()
    }
  })

  it('handles index failure while keeping local card & dialog updates working, then recovers on bounded retry', async () => {
    const startMs = Date.parse('2026-01-12T19:59:58.000Z')
    vi.setSystemTime(startMs)

    const harness = createHarness()
    let shouldFailIndex = true
    let indexAttempts = 0

    vi.stubGlobal('useGraphqlClient', () => ({
      execute: async () => {
        indexAttempts += 1
        if (shouldFailIndex) {
          throw new Error('502 Bad Gateway')
        }
        return {
          storeOpeningIndex: {
            scheduleVersion: 'v1-test',
            serverTime: new Date(Date.now()).toISOString(),
            entries: allIndexEntries,
          },
        }
      },
    }))

    const store3126Raw = rawDataset.stores.find((s) => String(s.storeId) === '3126')!
    const store3126Card = buildStoreCard(store3126Raw, startMs)

    const scope = effectScope()
    const queryKey = ref('{"filter":{},"page":1,"pageSize":12,"at":null}')
    const atOverride = ref<string | null>(null)
    const openNow = ref(false)
    const storesPayload = shallowRef<KeyedStoresPayload | null>({
      requestKey: queryKey.value,
      payload: buildStoresPayload(startMs),
      observedServerTime: null,
    })

    const result = scope.run(() => {
      const recon = useLiveStoreReconciliation({
        storesPayload,
        storesQueryKey: computed(() => queryKey.value),
        atOverride: computed(() => atOverride.value),
        openNow: computed(() => openNow.value),
        fetchStores: async () => ({
          requestKey: queryKey.value,
          payload: buildStoresPayload(Date.now()),
        }),
      })

      const modal = useStoreDetailModal({
        atOverride: computed(() => atOverride.value),
        clockMs: recon.clockMs,
        isMounted: recon.isMounted,
        findLoadedStore: () => store3126Card,
        getHoursByStoreId: recon.getHoursByStoreId,
      })

      return { recon, modal }
    })!

    result.modal.openStoreDetails(store3126Card)
    harness.mount()
    await flushMicrotasks()

    expect(indexAttempts).toBe(1)
    expect(result.recon.scheduleIndexHasError.value).toBe(true)
    expect(result.recon.liveOpenNowCount.value).toBeNull()

    // Advance 2s to 21:00 CET while index is still failed -> local card & open dialog STILL update!
    await vi.advanceTimersByTimeAsync(2_000)
    await flushMicrotasks()

    const liveCard = applyLiveStatusToStore(
      store3126Card,
      result.recon.clockMs.value,
      result.recon.getHoursByStoreId('3126'),
    )
    expect(liveCard.openingStatus.isOpen).toBe(false)
    expect(result.modal.detailStore.value?.openingStatus.isOpen).toBe(false)
    expect(result.modal.detailStore.value?.openingStatus.nextOpening?.relation).toBe('TOMORROW')

    // Backend recovers before the 15s exponential backoff retry
    shouldFailIndex = false
    await vi.advanceTimersByTimeAsync(15_000)
    await flushMicrotasks()

    expect(indexAttempts).toBe(2)
    expect(result.recon.scheduleIndexHasError.value).toBe(false)
    expect(result.recon.liveOpenNowCount.value).toBe(156)

    harness.unmount()
    scope.stop()
  })

  it('preserves frozen ?at=<ISO> with zero index fetches, clock corrections, or timers, and resumes cleanly when removed', async () => {
    const frozenIso = '2026-01-12T11:00:00.000Z'
    const realStartMs = Date.parse('2026-01-12T19:59:58.000Z')
    vi.setSystemTime(realStartMs)

    const harness = createHarness()
    let indexCalls = 0
    let getStoresCalls = 0

    vi.stubGlobal('useGraphqlClient', () => ({
      execute: async () => {
        indexCalls += 1
        return {
          storeOpeningIndex: {
            scheduleVersion: 'v1-test',
            serverTime: new Date(Date.now()).toISOString(),
            entries: allIndexEntries,
          },
        }
      },
    }))

    const scope = effectScope()
    const atOverride = ref<string | null>(frozenIso)
    const openNow = ref(true)
    const queryKey = computed(() =>
      JSON.stringify({ filter: { openNow: openNow.value }, page: 1, pageSize: 12, at: atOverride.value }),
    )
    const storesPayload = shallowRef<KeyedStoresPayload | null>({
      requestKey: queryKey.value,
      payload: buildStoresPayload(Date.parse(frozenIso), { openNow: true }),
      observedServerTime: null,
    })

    const recon = scope.run(() =>
      useLiveStoreReconciliation({
        storesPayload,
        storesQueryKey: queryKey,
        atOverride: computed(() => atOverride.value),
        openNow: computed(() => openNow.value),
        fetchStores: async () => {
          getStoresCalls += 1
          return {
            requestKey: queryKey.value,
            payload: buildStoresPayload(Date.now(), { openNow: true }),
          }
        },
      }),
    )!

    harness.mount()
    await flushMicrotasks()

    // Frozen mode: no index fetch, no timers, no time-driven refreshes across 10 minutes
    expect(recon.isFrozen.value).toBe(true)
    expect(recon.clockMs.value).toBe(Date.parse(frozenIso))
    expect(indexCalls).toBe(0)

    await vi.advanceTimersByTimeAsync(10 * 60 * 1_000)
    await flushMicrotasks()
    expect(indexCalls).toBe(0)
    expect(getStoresCalls).toBe(0)
    expect(recon.clockMs.value).toBe(Date.parse(frozenIso))

    // Remove ?at override -> resumes single live scheduler and loads index once
    vi.setSystemTime(Date.parse('2026-01-12T19:59:58.000Z'))
    atOverride.value = null
    storesPayload.value = {
      requestKey: queryKey.value,
      payload: buildStoresPayload(Date.parse('2026-01-12T19:59:58.000Z'), { openNow: true }),
      observedServerTime: null,
    }
    await flushMicrotasks()

    expect(recon.isFrozen.value).toBe(false)
    expect(indexCalls).toBe(1)
    expect(recon.liveOpenNowCount.value).toBe(562)

    await vi.advanceTimersByTimeAsync(2_000)
    await flushMicrotasks()
    expect(recon.liveOpenNowCount.value).toBe(156)
    expect(getStoresCalls).toBe(1)

    harness.unmount()
    scope.stop()
  })

  it('makes zero time-driven searches across 10 idle minutes without a transition, and aborts pending refreshes on query change or offline', async () => {
    const startMs = Date.parse('2026-01-12T13:05:10.000Z') // Monday 14:05 CET (no transitions in next 10m)
    vi.setSystemTime(startMs)

    const harness = createHarness()
    let getStoresCalls = 0
    let abortedSignals = 0

    vi.stubGlobal('useGraphqlClient', () => ({
      execute: async () => ({
        storeOpeningIndex: {
          scheduleVersion: 'v1-test',
          serverTime: new Date(Date.now()).toISOString(),
          entries: allIndexEntries,
        },
      }),
    }))

    const scope = effectScope()
    const queryKey = ref('{"filter":{"openNow":true},"page":1,"pageSize":12,"at":null}')
    const atOverride = ref<string | null>(null)
    const openNow = ref(true)
    const storesPayload = shallowRef<KeyedStoresPayload | null>({
      requestKey: queryKey.value,
      payload: buildStoresPayload(startMs, { openNow: true }),
      observedServerTime: null,
    })

    const recon = scope.run(() =>
      useLiveStoreReconciliation({
        storesPayload,
        storesQueryKey: computed(() => queryKey.value),
        atOverride: computed(() => atOverride.value),
        openNow: computed(() => openNow.value),
        fetchStores: async (signal) => {
          getStoresCalls += 1
          return new Promise<KeyedStoresPayload>((resolve, reject) => {
            signal.addEventListener('abort', () => {
              abortedSignals += 1
              reject(new DOMException('Aborted', 'AbortError'))
            })
            setTimeout(() => {
              resolve({
                requestKey: queryKey.value,
                payload: buildStoresPayload(Date.now(), { openNow: true }),
              })
            }, 5_000)
          })
        },
      }),
    )!

    harness.mount()
    await flushMicrotasks()

    // 10 idle minutes with no transition -> 0 GetStores requests
    await vi.advanceTimersByTimeAsync(10 * 60 * 1_000)
    await flushMicrotasks()
    expect(getStoresCalls).toBe(0)

    // Jump to 19:59:10Z (same :10 second offset as 13:15:10Z) and advance 50s to 20:00:00Z
    // so the scheduled minute boundary timer fires and starts an in-flight refresh
    vi.setSystemTime(Date.parse('2026-01-12T19:59:10.000Z'))
    await vi.advanceTimersByTimeAsync(50_000)
    await flushMicrotasks()
    expect(getStoresCalls).toBe(1)

    harness.browser.dispatchOffline()
    await flushMicrotasks()
    expect(abortedSignals).toBe(1)

    // Reconnect -> triggers a fresh reconciliation
    harness.browser.dispatchOnline()
    await flushMicrotasks()
    expect(getStoresCalls).toBe(2)

    // Change query while in-flight -> aborts!
    queryKey.value = '{"filter":{"openNow":true},"page":2,"pageSize":12,"at":null}'
    await flushMicrotasks()
    expect(abortedSignals).toBe(2)
    expect(recon.isOffline.value).toBe(false)

    harness.unmount()
    scope.stop()
  })

  it('reuses a fresh matching sessionStorage cache without deriving clock offset from cached data and reconciles membership swaps with equal count', async () => {
    const startMs = Date.parse('2026-01-12T19:59:58.000Z')
    vi.setSystemTime(startMs)

    const harness = createHarness()
    const storeA = {
      storeId: 'A',
      openingHours: {
        monday: { opensAt: '08:00', closesAt: '21:00' },
        tuesday: null,
        wednesday: null,
        thursday: null,
        friday: null,
        saturday: null,
        sunday: null,
      },
    }
    const storeB = {
      storeId: 'B',
      openingHours: {
        monday: { opensAt: '21:00', closesAt: '23:00' },
        tuesday: null,
        wednesday: null,
        thursday: null,
        friday: null,
        saturday: null,
        sunday: null,
      },
    }

    // Pre-populate sessionStorage cache with matching version (fetched 5 minutes ago)
    harness.browser.sessionStore.set(
      'jumbo-store-locator:opening-index:v1',
      JSON.stringify({
        scheduleVersion: 'v1-swap',
        fetchedAtMs: startMs - 5 * 60 * 1_000,
        entries: [storeA, storeB],
      }),
    )

    let indexNetworkCalls = 0
    let getStoresCalls = 0
    vi.stubGlobal('useGraphqlClient', () => ({
      execute: async () => {
        indexNetworkCalls += 1
        return {
          storeOpeningIndex: {
            scheduleVersion: 'v1-swap',
            serverTime: new Date(Date.now() - 30_000).toISOString(),
            entries: [storeA, storeB],
          },
        }
      },
    }))

    const scope = effectScope()
    const queryKey = ref('{"filter":{"openNow":true},"page":1,"pageSize":12,"at":null}')
    const atOverride = ref<string | null>(null)
    const openNow = ref(true)
    const storesPayload = shallowRef<KeyedStoresPayload | null>({
      requestKey: queryKey.value,
      payload: buildStoresPayload(startMs, { openNow: true, scheduleVersion: 'v1-swap' }),
      observedServerTime: null,
    })

    const recon = scope.run(() =>
      useLiveStoreReconciliation({
        storesPayload,
        storesQueryKey: computed(() => queryKey.value),
        atOverride: computed(() => atOverride.value),
        openNow: computed(() => openNow.value),
        fetchStores: async () => {
          getStoresCalls += 1
          return {
            requestKey: queryKey.value,
            payload: buildStoresPayload(Date.now(), { openNow: true, scheduleVersion: 'v1-swap' }),
          }
        },
      }),
    )!

    harness.mount()
    await flushMicrotasks()

    // Used sessionStorage cache: 0 network calls, clock untouched
    expect(indexNetworkCalls).toBe(0)
    expect(recon.clockMs.value).toBe(startMs)
    expect(recon.liveOpenNowCount.value).toBe(1) // store A is open

    // Advance 2s to 21:00 CET: A closes, B opens -> count stays 1, but membership changed!
    await vi.advanceTimersByTimeAsync(2_000)
    await flushMicrotasks()

    expect(recon.liveOpenNowCount.value).toBe(1) // still 1, now B!
    expect(getStoresCalls).toBe(1)

    harness.unmount()
    scope.stop()
  })
})
