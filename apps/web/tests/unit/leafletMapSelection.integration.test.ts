import type L from 'leaflet'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, readonly, ref, watch } from 'vue'
import { useLeafletMap } from '../../app/composables/useLeafletMap'
import type { StoreMapPinItem } from '../../app/utils/liveStoreStatus'

function makePin(overrides: Partial<StoreMapPinItem> = {}): StoreMapPinItem {
  return {
    storeId: '3126',
    name: 'Jumbo Eindhoven Nederlandplein',
    displayCity: 'Eindhoven',
    formattedAddress: 'Nederlandplein 100, 5628 AJ Eindhoven',
    locationType: 'SUPERMARKET',
    latitude: 51.47,
    longitude: 5.47,
    isOpen: true,
    hasOpeningHours: true,
    closesAt: '21:00',
    closesAtInstant: '2026-01-12T20:00:00.000Z',
    nextOpening: null,
    ...overrides,
  }
}

interface FakeMarker {
  storeTitle: string
  latLng: [number, number]
  icon: L.DivIconOptions
  popupOpen: boolean
  popupOpenCount: number
  popupUpdateCount: number
  listeners: Map<string, Set<() => void>>
  bindPopup: (fn: () => HTMLElement) => FakeMarker
  on: (event: string, cb: () => void) => FakeMarker
  emit: (event: string) => void
  setIcon: (icon: L.DivIconOptions) => void
  setLatLng: (coords: [number, number]) => void
  getLatLng: () => [number, number]
  openPopup: () => void
  closePopup: () => void
  isPopupOpen: () => boolean
  getPopup: () => { update: () => void }
}

function createFakeLeafletEnv(options: { asyncClusterCallback?: boolean } = {}) {
  const markers = new Set<FakeMarker>()
  const pendingClusterCallbacks: Array<() => void> = []
  let currentZoom = 7
  let currentCenter: [number, number] = [52.1326, 5.2913]
  let setViewCalls = 0
  let fitBoundsCalls = 0
  let panToCalls = 0

  const mapStub = {
    getZoom: () => currentZoom,
    getMinZoom: () => 6,
    getMaxZoom: () => 19,
    getBounds: () => ({
      contains: () => true,
    }),
    on: vi.fn(),
    addLayer: vi.fn(),
    setView: vi.fn((latLng: [number, number], zoom: number) => {
      currentCenter = latLng
      currentZoom = zoom
      setViewCalls += 1
    }),
    panTo: vi.fn((latLng: [number, number]) => {
      currentCenter = latLng
      panToCalls += 1
    }),
    fitBounds: vi.fn(() => {
      fitBoundsCalls += 1
    }),
    zoomIn: vi.fn(() => {
      currentZoom += 1
    }),
    zoomOut: vi.fn(() => {
      currentZoom -= 1
    }),
    closePopup: vi.fn(() => {
      for (const m of markers) {
        if (m.popupOpen) m.closePopup()
      }
    }),
    invalidateSize: vi.fn(),
    remove: vi.fn(),
  }

  const clusterLayer = {
    addLayer: vi.fn((marker: FakeMarker) => {
      markers.add(marker)
    }),
    removeLayer: vi.fn((marker: FakeMarker) => {
      markers.delete(marker)
    }),
    zoomToShowLayer: vi.fn((_marker: FakeMarker, cb: () => void) => {
      if (options.asyncClusterCallback) {
        pendingClusterCallbacks.push(cb)
      } else {
        cb()
      }
    }),
  }

  const leafletStub = {
    map: vi.fn(() => mapStub),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    layerGroup: vi.fn(() => clusterLayer),
    markerClusterGroup: vi.fn(() => clusterLayer),
    latLngBounds: vi.fn((points: Array<[number, number]>) => points),
    divIcon: vi.fn((opts: L.DivIconOptions) => opts),
    marker: vi.fn((latLng: [number, number], opts: { icon: L.DivIconOptions; title: string }) => {
      const marker: FakeMarker = {
        storeTitle: opts.title,
        latLng,
        icon: opts.icon,
        popupOpen: false,
        popupOpenCount: 0,
        popupUpdateCount: 0,
        listeners: new Map(),
        bindPopup() {
          return this
        },
        on(event: string, cb: () => void) {
          if (!this.listeners.has(event)) this.listeners.set(event, new Set())
          this.listeners.get(event)!.add(cb)
          return this
        },
        emit(event: string) {
          for (const cb of this.listeners.get(event) ?? []) cb()
        },
        setIcon(icon: L.DivIconOptions) {
          this.icon = icon
        },
        setLatLng(coords: [number, number]) {
          this.latLng = coords
        },
        getLatLng() {
          return this.latLng
        },
        openPopup() {
          this.popupOpen = true
          this.popupOpenCount += 1
          this.emit('popupopen')
        },
        closePopup() {
          this.popupOpen = false
          this.emit('popupclose')
        },
        isPopupOpen() {
          return this.popupOpen
        },
        getPopup() {
          return {
            update: () => {
              this.popupUpdateCount += 1
            },
          }
        },
      }
      return marker
    }),
  } as unknown as typeof L

  return {
    leafletStub,
    mapStub,
    clusterLayer,
    markers,
    pendingClusterCallbacks,
    getStats: () => ({ currentZoom, currentCenter, setViewCalls, fitBoundsCalls, panToCalls }),
    resetMoveCounters: () => {
      setViewCalls = 0
      fitBoundsCalls = 0
      panToCalls = 0
    },
    setManualViewport: (center: [number, number], zoom: number) => {
      currentCenter = center
      currentZoom = zoom
    },
  }
}

function setupVueGlobals(leafletStub: typeof L) {
  const mountedCallbacks: Array<() => Promise<void> | void> = []
  const unmountCallbacks: Array<() => void> = []

  vi.stubGlobal('ref', ref)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('readonly', readonly)
  vi.stubGlobal('nextTick', nextTick)
  vi.stubGlobal('onMounted', (cb: () => Promise<void> | void) => {
    mountedCallbacks.push(cb)
  })
  vi.stubGlobal('onBeforeUnmount', (cb: () => void) => {
    unmountCallbacks.push(cb)
  })
  vi.stubGlobal('window', { L: leafletStub })

  return {
    async mount() {
      while (mountedCallbacks.length > 0) {
        await mountedCallbacks.shift()?.()
      }
    },
    unmount() {
      while (unmountCallbacks.length > 0) {
        unmountCallbacks.shift()?.()
      }
    },
  }
}

describe('useLeafletMap delayed selection & unknown pin semantics', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resolves delayed Show on map selection when Leaflet initializes BEFORE GetStoreMapPins arrives (Order A)', async () => {
    const env = createFakeLeafletEnv()
    const lifecycle = setupVueGlobals(env.leafletStub)

    const containerRef = ref<HTMLElement | null>({ focus: vi.fn() } as unknown as HTMLElement)
    const pins = ref<StoreMapPinItem[]>([])
    const filterKey = ref('all')
    const selectedStoreId = ref<string | null>('3126')

    const scope = effectScope()
    const mapApi = scope.run(() =>
      useLeafletMap({
        leaflet: env.leafletStub,
        containerRef,
        pins,
        filterKey,
        selectedStoreId,
        translate: (key) => key,
        onSelectStore: vi.fn(),
        onFocusStore: (id) => {
          selectedStoreId.value = id
        },
        onClearSelection: () => {
          selectedStoreId.value = null
        },
      }),
    )!

    await lifecycle.mount()
    expect(mapApi.isReady.value).toBe(true)
    expect(env.markers.size).toBe(0)

    pins.value = [
      makePin({ storeId: '3126', name: 'Jumbo Eindhoven Nederlandplein' }),
      makePin({ storeId: '4699', name: 'Jumbo Eindhoven Pagelaan', latitude: 51.45, longitude: 5.49 }),
    ]
    await nextTick()

    const marker3126 = Array.from(env.markers).find((m) => m.storeTitle.includes('Nederlandplein'))!
    expect(marker3126.popupOpen).toBe(true)
    expect(marker3126.popupOpenCount).toBe(1)
    expect(env.getStats().currentZoom).toBe(14)
    expect(env.getStats().fitBoundsCalls).toBe(0)

    env.setManualViewport([51.5, 5.5], 16)
    env.resetMoveCounters()
    pins.value = [
      makePin({ storeId: '3126', isOpen: false, closesAt: null, name: 'Jumbo Eindhoven Nederlandplein' }),
      makePin({ storeId: '4699', name: 'Jumbo Eindhoven Pagelaan', latitude: 51.45, longitude: 5.49 }),
    ]
    await nextTick()

    expect(env.getStats().currentZoom).toBe(16)
    expect(env.getStats().setViewCalls).toBe(0)
    expect(env.getStats().fitBoundsCalls).toBe(0)
    expect(marker3126.popupUpdateCount).toBe(1)

    marker3126.closePopup()
    await nextTick()
    expect(selectedStoreId.value).toBeNull()

    pins.value = [
      makePin({ storeId: '3126', isOpen: true, closesAt: '21:00', name: 'Jumbo Eindhoven Nederlandplein' }),
    ]
    await nextTick()
    expect(marker3126.popupOpen).toBe(false)
    expect(marker3126.popupOpenCount).toBe(1)

    lifecycle.unmount()
    scope.stop()
  })

  it('resolves selection when GetStoreMapPins arrives BEFORE Leaflet finishes mounting (Order B) and cancels stale target on rapid switch', async () => {
    const env = createFakeLeafletEnv({ asyncClusterCallback: true })
    const lifecycle = setupVueGlobals(env.leafletStub)

    const containerRef = ref<HTMLElement | null>({ focus: vi.fn() } as unknown as HTMLElement)
    const pins = ref<StoreMapPinItem[]>([
      makePin({ storeId: '3126', name: 'Store A' }),
      makePin({ storeId: '4699', name: 'Store B', latitude: 51.45, longitude: 5.49 }),
    ])
    const filterKey = ref('all')
    const selectedStoreId = ref<string | null>('3126')

    const scope = effectScope()
    scope.run(() =>
      useLeafletMap({
        leaflet: env.leafletStub,
        containerRef,
        pins,
        filterKey,
        selectedStoreId,
        translate: (key) => key,
        onSelectStore: vi.fn(),
        onFocusStore: (id) => {
          selectedStoreId.value = id
        },
        onClearSelection: () => {
          selectedStoreId.value = null
        },
      }),
    )

    await lifecycle.mount()
    expect(env.pendingClusterCallbacks).toHaveLength(1)
    expect(env.getStats().fitBoundsCalls).toBe(0)

    selectedStoreId.value = '4699'
    await nextTick()
    expect(env.pendingClusterCallbacks).toHaveLength(2)

    env.pendingClusterCallbacks[0]?.()
    env.pendingClusterCallbacks[1]?.()

    const markerA = Array.from(env.markers).find((m) => m.storeTitle === 'Store A')!
    const markerB = Array.from(env.markers).find((m) => m.storeTitle === 'Store B')!

    expect(markerA.popupOpen).toBe(false)
    expect(markerA.popupOpenCount).toBe(0)
    expect(markerB.popupOpen).toBe(true)
    expect(markerB.popupOpenCount).toBe(1)

    lifecycle.unmount()
    scope.stop()
  })

  it('uses neutral unknown styling (not red closed styling) for pins without opening hours', async () => {
    const env = createFakeLeafletEnv()
    const lifecycle = setupVueGlobals(env.leafletStub)

    const containerRef = ref<HTMLElement | null>({ focus: vi.fn() } as unknown as HTMLElement)
    const pins = ref<StoreMapPinItem[]>([
      makePin({ storeId: '3071', name: 'Jumbo Leeuwarden Lieuwenburg', isOpen: false, hasOpeningHours: false, closesAt: null }),
      makePin({ storeId: '3126', name: 'Jumbo Eindhoven Nederlandplein', isOpen: false, hasOpeningHours: true, closesAt: null }),
    ])

    const scope = effectScope()
    scope.run(() =>
      useLeafletMap({
        leaflet: env.leafletStub,
        containerRef,
        pins,
        filterKey: ref('all'),
        selectedStoreId: ref(null),
        translate: (key) => key,
        onSelectStore: vi.fn(),
        onFocusStore: vi.fn(),
        onClearSelection: vi.fn(),
      }),
    )

    await lifecycle.mount()

    const unknownMarker = Array.from(env.markers).find((m) => m.storeTitle.includes('Lieuwenburg'))!
    const closedMarker = Array.from(env.markers).find((m) => m.storeTitle.includes('Nederlandplein'))!

    expect(unknownMarker.icon.className).toContain('jumbo-map-pin--unknown')
    expect(unknownMarker.icon.html).toContain('var(--color-jumbo-muted)')
    expect(unknownMarker.icon.html).not.toContain('var(--color-jumbo-closed)')

    expect(closedMarker.icon.className).toContain('jumbo-map-pin--closed')
    expect(closedMarker.icon.html).toContain('var(--color-jumbo-closed)')

    lifecycle.unmount()
    scope.stop()
  })

  it('calls invalidateSize when map container resizes (e.g. Split -> Map-only view)', async () => {
    const env = createFakeLeafletEnv()
    const lifecycle = setupVueGlobals(env.leafletStub)

    let resizeCallback: ResizeObserverCallback | null = null
    const observeSpy = vi.fn()
    const disconnectSpy = vi.fn()

    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb
      }
      observe = observeSpy
      unobserve = vi.fn()
      disconnect = disconnectSpy
    }

    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', vi.fn())

    const containerEl = {
      focus: vi.fn(),
      clientWidth: 480,
      clientHeight: 620,
    } as unknown as HTMLElement
    const containerRef = ref<HTMLElement | null>(containerEl)

    const scope = effectScope()
    scope.run(() =>
      useLeafletMap({
        leaflet: env.leafletStub,
        containerRef,
        pins: ref([makePin()]),
        filterKey: ref('all'),
        selectedStoreId: ref(null),
        translate: (key) => key,
        onSelectStore: vi.fn(),
        onFocusStore: vi.fn(),
        onClearSelection: vi.fn(),
      }),
    )

    await lifecycle.mount()
    expect(observeSpy).toHaveBeenCalledWith(containerEl)
    expect(env.mapStub.invalidateSize).not.toHaveBeenCalled()

    // Initial observation with identical dimensions should be a no-op
    resizeCallback?.(
      [{ contentRect: { width: 480, height: 620 } } as ResizeObserverEntry],
      {} as ResizeObserver,
    )
    expect(env.mapStub.invalidateSize).not.toHaveBeenCalled()

    // Switching from Split to Map-only widens the container
    resizeCallback?.(
      [{ contentRect: { width: 1216, height: 620 } } as ResizeObserverEntry],
      {} as ResizeObserver,
    )
    expect(env.mapStub.invalidateSize).toHaveBeenCalledTimes(1)
    expect(env.mapStub.invalidateSize).toHaveBeenCalledWith({ pan: false })

    // Hiding (0x0) and re-showing at the same size should also re-invalidate
    resizeCallback?.(
      [{ contentRect: { width: 0, height: 0 } } as ResizeObserverEntry],
      {} as ResizeObserver,
    )
    expect(env.mapStub.invalidateSize).toHaveBeenCalledTimes(1)

    resizeCallback?.(
      [{ contentRect: { width: 1216, height: 620 } } as ResizeObserverEntry],
      {} as ResizeObserver,
    )
    expect(env.mapStub.invalidateSize).toHaveBeenCalledTimes(2)

    lifecycle.unmount()
    expect(disconnectSpy).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})
