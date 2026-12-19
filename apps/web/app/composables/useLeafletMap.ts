import type L from 'leaflet'
import type { Ref } from 'vue'
import type { StoreMapPinItem } from '~/utils/liveStoreStatus'
import {
  buildStorePopupHtml,
  createStorePinIcon,
  hasPinStatusChanged,
} from '~/utils/mapTemplates'
import type { TranslatorFn } from '~/utils/openingStatus'

const NL_CENTER: [number, number] = [52.1326, 5.2913]
const NL_DEFAULT_ZOOM = 7
const NL_MIN_ZOOM = 6
const NL_MAX_ZOOM = 19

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

  let leafletRef: typeof L | null = null
  let mapInstance: L.Map | null = null
  let markersLayer: L.LayerGroup | null = null
  const markerById = new Map<string, { marker: L.Marker; pin: StoreMapPinItem }>()
  let isSyncingMarkers = false
  let internalSelectionId: string | null = null
  let pendingFitBounds = false

  function bindPopupAction(marker: L.Marker, storeId: string) {
    const popupEl = marker.getPopup()?.getElement()
    const btn = popupEl?.querySelector<HTMLButtonElement>('[data-open-store-id]')
    if (btn) {
      btn.onclick = () => onSelectStore(storeId)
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
      icon: createStorePinIcon(leafletRef, pin.isOpen, isSelected),
      title: pin.name,
    })

    marker.bindPopup(buildStorePopupHtml(pin, translate))
    marker.on('popupopen', (event) => {
      if (!isSyncingMarkers && selectedStoreId.value !== pin.storeId) {
        internalSelectionId = pin.storeId
        onFocusStore(pin.storeId)
      }
      const popupEl = event.popup.getElement()
      const btn = popupEl?.querySelector<HTMLButtonElement>('[data-open-store-id]')
      if (btn) {
        btn.onclick = () => onSelectStore(pin.storeId)
      }
    })
    marker.on('popupclose', () => {
      if (!isSyncingMarkers && selectedStoreId.value === pin.storeId) {
        onClearSelection()
      }
    })

    return marker
  }

  /**
   * Incrementally diffs markers against `markerById` (CR-007) so live `openNow` transitions
   * never destroy clusters, close open popups, or reset the user's zoom/pan viewport.
   */
  function syncMarkersIncrementally(nextPins: readonly StoreMapPinItem[], fitView: boolean) {
    if (!leafletRef || !mapInstance || !markersLayer) return

    isSyncingMarkers = true

    const nextIds = new Set<string>()
    for (const pin of nextPins) {
      nextIds.add(pin.storeId)
    }

    // Remove markers that are no longer present
    for (const [storeId, entry] of markerById) {
      if (!nextIds.has(storeId)) {
        markersLayer.removeLayer(entry.marker)
        markerById.delete(storeId)
      }
    }

    const coords: Array<[number, number]> = []

    // Add newly appeared markers or update existing markers in place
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
          createStorePinIcon(leafletRef, pin.isOpen, pin.storeId === selectedStoreId.value),
        )
        existing.marker.setPopupContent(buildStorePopupHtml(pin, translate))
        if (existing.marker.isPopupOpen()) {
          bindPopupAction(existing.marker, pin.storeId)
        }
      }
    }

    isSyncingMarkers = false

    if (fitView) {
      fitBoundsToPins(coords)
    }
  }

  function focusSelectedPin(storeId: string) {
    if (!mapInstance || !markersLayer) return
    const entry = markerById.get(storeId)
    if (!entry) return
    const { marker } = entry

    const openMarker = () => {
      mapInstance?.setView(marker.getLatLng(), Math.max(mapInstance.getZoom(), 14), {
        animate: true,
      })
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
    mapInstance?.closePopup()
    if (selectedStoreId.value) {
      onClearSelection()
    }
    fitBoundsToPins()
  }

  onMounted(async () => {
    await nextTick()
    const container = containerRef.value
    if (!container) return

    try {
      const leafletLib = (
        typeof leaflet?.map === 'function'
          ? leaflet
          : (window as unknown as { L?: typeof L }).L
      ) as typeof L | undefined

      if (!leafletLib) {
        throw new Error('Leaflet library failed to initialize')
      }
      leafletRef = leafletLib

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

      leafletLib
        .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: NL_MAX_ZOOM,
        })
        .addTo(mapInstance)

      const globalWithL = window as unknown as {
        L?: typeof L & {
          markerClusterGroup?: (options?: L.MarkerClusterGroupOptions) => L.MarkerClusterGroup
        }
      }
      globalWithL.L = Object.assign({}, leafletLib)

      try {
        await import('leaflet.markercluster')
      } catch {
        // Graceful fallback if cluster plugin does not attach in ESM environment
      }

      const clusterFactory = globalWithL.L?.markerClusterGroup
      markersLayer = clusterFactory
        ? clusterFactory({
            showCoverageOnHover: false,
            maxClusterRadius: 48,
            spiderfyOnMaxZoom: true,
          })
        : leafletLib.layerGroup()

      mapInstance.addLayer(markersLayer)

      syncMarkersIncrementally(pins.value, pins.value.length > 0)
      pendingFitBounds = pins.value.length === 0
      syncZoomAvailability()
      isReady.value = true

      if (selectedStoreId.value) {
        focusSelectedPin(selectedStoreId.value)
      }
    } catch (err) {
      console.error('[StoreMap] Failed to initialize Leaflet map:', err)
    }
  })

  watch(filterKey, () => {
    pendingFitBounds = true
  })

  watch(pins, (nextPins) => {
    const shouldFit = pendingFitBounds
    if (nextPins.length > 0 || shouldFit) {
      pendingFitBounds = false
    }
    syncMarkersIncrementally(nextPins, shouldFit)
  })

  watch(selectedStoreId, (nextId, prevId) => {
    if (!leafletRef) return
    if (prevId) {
      const prevEntry = markerById.get(prevId)
      if (prevEntry) {
        prevEntry.marker.setIcon(createStorePinIcon(leafletRef, prevEntry.pin.isOpen, false))
      }
    }
    if (nextId) {
      const nextEntry = markerById.get(nextId)
      if (nextEntry) {
        nextEntry.marker.setIcon(createStorePinIcon(leafletRef, nextEntry.pin.isOpen, true))
      }
      if (nextId !== internalSelectionId) {
        focusSelectedPin(nextId)
      }
    }
    internalSelectionId = null
  })

  onBeforeUnmount(() => {
    if (mapInstance) {
      mapInstance.remove()
      mapInstance = null
    }
    markersLayer = null
    markerById.clear()
  })

  return {
    isReady,
    canZoomIn,
    canZoomOut,
    zoomIn,
    zoomOut,
    resetView,
  }
}
