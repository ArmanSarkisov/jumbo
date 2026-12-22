import type L from 'leaflet'
import type { Ref } from 'vue'
import type { StoreMapPinItem } from '~/utils/liveStoreStatus'
import {
  createStorePinIcon,
  createStorePopupElement,
  hasPinStatusChanged,
} from '~/utils/mapTemplates'
import { resolveOpeningDisplayState, type TranslatorFn } from '~/utils/openingStatus'

const NL_CENTER: [number, number] = [52.1326, 5.2913]
const NL_DEFAULT_ZOOM = 7
const NL_MIN_ZOOM = 6
const NL_MAX_ZOOM = 19

type LeafletWithCluster = typeof L & {
  markerClusterGroup?: (options?: L.MarkerClusterGroupOptions) => L.MarkerClusterGroup
}

function getWindowWithLeaflet(): { L?: LeafletWithCluster } {
  return window as unknown as { L?: LeafletWithCluster }
}

function resolveLeaflet(leaflet: typeof L): typeof L | undefined {
  return typeof leaflet?.map === 'function' ? leaflet : getWindowWithLeaflet().L
}

async function createMarkersLayer(leafletLib: typeof L): Promise<L.LayerGroup> {
  const globalWithL = getWindowWithLeaflet()
  globalWithL.L = Object.assign({}, leafletLib)

  await import('leaflet.markercluster').catch(() => undefined)

  const clusterFactory = globalWithL.L?.markerClusterGroup
  return clusterFactory
    ? clusterFactory({
        showCoverageOnHover: false,
        maxClusterRadius: 64,
        spiderfyOnMaxZoom: true,
      })
    : leafletLib.layerGroup()
}

export interface UseLeafletMapOptions {
  leaflet: typeof L
  containerRef: Ref<HTMLElement | null>
  pins: Ref<readonly StoreMapPinItem[]>
  filterKey: Ref<string>
  selectedStoreId: Ref<string | null | undefined>
  translate: TranslatorFn
  onSelectStore: (storeId: string) => void
  onFocusStore: (storeId: string) => void
  onClearSelection: () => void
}

export function useLeafletMap(options: UseLeafletMapOptions) {
  const {
    leaflet,
    containerRef,
    pins,
    filterKey,
    selectedStoreId,
    translate,
    onSelectStore,
    onFocusStore,
    onClearSelection,
  } = options

  const isReady = ref(false)
  const canZoomIn = ref(true)
  const canZoomOut = ref(true)

  let isUnmounted = false
  let leafletRef: typeof L | null = null
  let mapInstance: L.Map | null = null
  let markersLayer: L.LayerGroup | null = null
  const markerById = new Map<string, { marker: L.Marker; pin: StoreMapPinItem }>()
  let isSyncingMarkers = false
  let internalSelectionId: string | null = null
  let pendingFitBounds = false
  let pendingFocusStoreId: string | null = selectedStoreId.value ?? null
  let focusRequestToken = 0
  let resizeObserver: ResizeObserver | null = null
  let resizeRafId: number | null = null

  function cancelPendingFocus() {
    pendingFocusStoreId = null
    focusRequestToken += 1
  }

  function updateMarkerIcon(storeId: string | null | undefined, isSelected: boolean) {
    if (!leafletRef || !storeId) return
    const entry = markerById.get(storeId)
    if (entry) {
      entry.marker.setIcon(
        createStorePinIcon(leafletRef, resolveOpeningDisplayState(entry.pin), isSelected),
      )
    }
  }

  function fitBoundsToPins(coords?: Array<[number, number]>) {
    if (!leafletRef || !mapInstance) return
    const points =
      coords ?? pins.value.map((pin): [number, number] => [pin.latitude, pin.longitude])

    if (points.length === 0) {
      mapInstance.setView(NL_CENTER, NL_DEFAULT_ZOOM)
    } else if (points.length === 1 && points[0]) {
      mapInstance.setView(points[0], 14)
    } else {
      mapInstance.fitBounds(leafletRef.latLngBounds(points), {
        padding: [36, 36],
        maxZoom: 13,
      })
    }
  }

  function createManagedMarker(pin: StoreMapPinItem): L.Marker | null {
    if (!leafletRef) return null
    const isSelected = pin.storeId === selectedStoreId.value
    const marker = leafletRef.marker([pin.latitude, pin.longitude], {
      icon: createStorePinIcon(leafletRef, resolveOpeningDisplayState(pin), isSelected),
      title: pin.name,
    })

    marker.bindPopup(() =>
      createStorePopupElement(
        markerById.get(pin.storeId)?.pin ?? pin,
        translate,
        onSelectStore,
      ),
    )
    marker.on('popupopen', () => {
      if (!isSyncingMarkers && selectedStoreId.value !== pin.storeId) {
        internalSelectionId = pin.storeId
        onFocusStore(pin.storeId)
      }
    })
    marker.on('popupclose', () => {
      if (!isSyncingMarkers && selectedStoreId.value === pin.storeId) {
        cancelPendingFocus()
        onClearSelection()
      }
    })

    return marker
  }

  function syncMarkersIncrementally(nextPins: readonly StoreMapPinItem[], fitView: boolean) {
    if (!leafletRef || !mapInstance || !markersLayer) return

    const coords: Array<[number, number]> = []
    isSyncingMarkers = true
    try {
      const nextIds = new Set(nextPins.map((pin) => pin.storeId))

      for (const [storeId, entry] of markerById) {
        if (!nextIds.has(storeId)) {
          markersLayer.removeLayer(entry.marker)
          markerById.delete(storeId)
        }
      }

      for (const pin of nextPins) {
        coords.push([pin.latitude, pin.longitude])
        const existing = markerById.get(pin.storeId)

        if (!existing) {
          const marker = createManagedMarker(pin)
          if (marker) {
            markersLayer.addLayer(marker)
            markerById.set(pin.storeId, { marker, pin })
          }
          continue
        }

        const coordsChanged =
          existing.pin.latitude !== pin.latitude || existing.pin.longitude !== pin.longitude
        const statusChanged = hasPinStatusChanged(existing.pin, pin)
        existing.pin = pin

        if (coordsChanged) {
          existing.marker.setLatLng([pin.latitude, pin.longitude])
        }

        if (statusChanged) {
          existing.marker.setIcon(
            createStorePinIcon(
              leafletRef,
              resolveOpeningDisplayState(pin),
              pin.storeId === selectedStoreId.value,
            ),
          )
          if (existing.marker.isPopupOpen()) {
            existing.marker.getPopup()?.update()
          }
        }
      }
    } finally {
      isSyncingMarkers = false
    }

    if (fitView) {
      fitBoundsToPins(coords)
    }
  }

  function tryResolvePendingFocus(): boolean {
    if (isUnmounted || !mapInstance || !markersLayer || !pendingFocusStoreId) {
      return false
    }
    const targetId = pendingFocusStoreId
    const entry = markerById.get(targetId)
    if (!entry) return false

    pendingFocusStoreId = null
    const token = ++focusRequestToken
    const { marker } = entry

    const openMarker = () => {
      if (isUnmounted || token !== focusRequestToken || selectedStoreId.value !== targetId) {
        return
      }
      if (!mapInstance || markerById.get(targetId)?.marker !== marker) {
        return
      }
      const targetLatLng = marker.getLatLng()
      if (mapInstance.getZoom() < 14) {
        mapInstance.setView(targetLatLng, 14, { animate: false })
      } else if (!mapInstance.getBounds().contains(targetLatLng)) {
        mapInstance.panTo(targetLatLng, { animate: false })
      }
      marker.openPopup()
    }

    const clusterCandidate = markersLayer as L.LayerGroup & {
      zoomToShowLayer?: (layer: L.Layer, cb: () => void) => void
    }

    if (typeof clusterCandidate.zoomToShowLayer === 'function') {
      clusterCandidate.zoomToShowLayer(marker, openMarker)
    } else {
      openMarker()
    }

    return true
  }

  function syncZoomAvailability() {
    if (!mapInstance) return
    const currentZoom = mapInstance.getZoom()
    canZoomIn.value = currentZoom < mapInstance.getMaxZoom()
    canZoomOut.value = currentZoom > mapInstance.getMinZoom()
  }

  function zoomIn() {
    mapInstance?.zoomIn()
  }

  function zoomOut() {
    mapInstance?.zoomOut()
  }

  function resetView() {
    cancelPendingFocus()
    mapInstance?.closePopup()
    if (selectedStoreId.value) {
      onClearSelection()
    }
    fitBoundsToPins()
  }

  onMounted(async () => {
    await nextTick()
    if (isUnmounted) return

    try {
      const leafletLib = resolveLeaflet(leaflet)
      if (!leafletLib) {
        throw new Error('Leaflet library failed to initialize')
      }

      const layer = await createMarkersLayer(leafletLib)
      const container = containerRef.value
      if (isUnmounted || !container) return

      leafletRef = leafletLib
      markersLayer = layer

      const nativeFocus = container.focus.bind(container)
      container.focus = (focusOptions?: FocusOptions) => {
        nativeFocus({ preventScroll: true, ...focusOptions })
      }

      mapInstance = leafletLib.map(container, {
        center: NL_CENTER,
        zoom: NL_DEFAULT_ZOOM,
        minZoom: NL_MIN_ZOOM,
        maxZoom: NL_MAX_ZOOM,
        zoomControl: false,
        scrollWheelZoom: true,
      })

      mapInstance.on('zoomend', syncZoomAvailability)
      mapInstance.addLayer(markersLayer)

      const hasPendingSelection = Boolean(
        pendingFocusStoreId && pins.value.some((pin) => pin.storeId === pendingFocusStoreId),
      )
      syncMarkersIncrementally(pins.value, pins.value.length > 0 && !hasPendingSelection)
      pendingFitBounds = pins.value.length === 0

      leafletLib
        .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: NL_MAX_ZOOM,
          crossOrigin: true,
        })
        .addTo(mapInstance)

      syncZoomAvailability()
      isReady.value = true

      if (typeof ResizeObserver !== 'undefined') {
        let lastObservedWidth = Math.round(container.clientWidth)
        let lastObservedHeight = Math.round(container.clientHeight)

        resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[entries.length - 1]
          const width = Math.round(entry?.contentRect.width ?? container.clientWidth)
          const height = Math.round(entry?.contentRect.height ?? container.clientHeight)

          if (width <= 0 || height <= 0) {
            lastObservedWidth = 0
            lastObservedHeight = 0
            return
          }
          if (width === lastObservedWidth && height === lastObservedHeight) {
            return
          }

          lastObservedWidth = width
          lastObservedHeight = height

          const flushInvalidate = () => {
            resizeRafId = null
            if (isUnmounted || !mapInstance) return
            mapInstance.invalidateSize({ pan: false })
          }

          if (typeof requestAnimationFrame === 'function') {
            if (resizeRafId !== null && typeof cancelAnimationFrame === 'function') {
              cancelAnimationFrame(resizeRafId)
            }
            resizeRafId = requestAnimationFrame(flushInvalidate)
          } else {
            flushInvalidate()
          }
        })
        resizeObserver.observe(container)
      }

      tryResolvePendingFocus()
    } catch (err) {
      console.error('[StoreMap] Failed to initialize Leaflet map:', err)
    }
  })

  watch(filterKey, () => {
    pendingFitBounds = true
  })

  watch(pins, (nextPins) => {
    if (!mapInstance) return
    const willResolveSelection = Boolean(
      pendingFocusStoreId && nextPins.some((pin) => pin.storeId === pendingFocusStoreId),
    )
    const shouldFit = pendingFitBounds && !willResolveSelection
    pendingFitBounds = false
    syncMarkersIncrementally(nextPins, shouldFit)
    tryResolvePendingFocus()
  })

  watch(selectedStoreId, (nextId, prevId) => {
    updateMarkerIcon(prevId, false)
    updateMarkerIcon(nextId, true)

    if (!nextId) {
      cancelPendingFocus()
      internalSelectionId = null
      return
    }

    if (nextId === internalSelectionId) {
      cancelPendingFocus()
      internalSelectionId = null
      return
    }

    focusRequestToken += 1
    pendingFocusStoreId = nextId
    tryResolvePendingFocus()
    internalSelectionId = null
  })

  onBeforeUnmount(() => {
    isUnmounted = true
    cancelPendingFocus()
    resizeObserver?.disconnect()
    resizeObserver = null
    if (resizeRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(resizeRafId)
      resizeRafId = null
    }
    if (mapInstance) {
      mapInstance.remove()
      mapInstance = null
    }
    markersLayer = null
    markerById.clear()
  })

  return {
    isReady: readonly(isReady),
    canZoomIn: readonly(canZoomIn),
    canZoomOut: readonly(canZoomOut),
    zoomIn,
    zoomOut,
    resetView,
  }
}
