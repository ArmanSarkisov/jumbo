<script setup lang="ts">
import L from 'leaflet'
import { LocateFixed, Minus, Plus } from 'lucide-vue-next'
import type { GetStoreMapPinsQuery } from '~/graphql/generated/graphql'
import { formatOpeningStatusSummary } from '~/utils/openingStatus'

export type StoreMapPinItem = GetStoreMapPinsQuery['storeMapPins'][number]

const props = defineProps<{
  pins: readonly StoreMapPinItem[]
  totalMatchingCount: number
  selectedStoreId?: string | null
  heightClass?: string
}>()

const emit = defineEmits<{
  selectStore: [storeId: string]
  focusStore: [storeId: string]
  clearSelection: []
}>()

const { t } = useI18n()
const mapContainerRef = ref<HTMLElement | null>(null)
const isReady = ref(false)
const canZoomIn = ref(true)
const canZoomOut = ref(true)

const NL_CENTER: [number, number] = [52.1326, 5.2913]
const NL_DEFAULT_ZOOM = 7
const NL_MIN_ZOOM = 6
const NL_MAX_ZOOM = 19

let leafletRef: typeof L | null = null
let mapInstance: L.Map | null = null
let markersLayer: L.LayerGroup | null = null
const markerById = new Map<string, { marker: L.Marker; pin: StoreMapPinItem }>()
let isRenderingMarkers = false
let internalSelectionId: string | null = null

const omittedCount = computed(() =>
  Math.max(0, props.totalMatchingCount - props.pins.length),
)

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function createPinIcon(isOpen: boolean, isSelected: boolean): L.DivIcon | undefined {
  if (!leafletRef) return undefined
  const size = isSelected ? 34 : 26
  const fill = isSelected ? '#1A1A1A' : '#FDC513'
  const stroke = isSelected ? '#FDC513' : '#1A1A1A'
  const dot = isOpen ? '#146C2E' : '#991B1B'

  return leafletRef.divIcon({
    className: 'jumbo-map-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M14 2C8.48 2 4 6.48 4 12C4 18.75 14 26 14 26C14 26 24 18.75 24 12C24 6.48 19.52 2 14 2Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="14" cy="11.5" r="4" fill="${dot}" stroke="#FFFFFF" stroke-width="1.5"/>
    </svg>`,
  })
}

function buildPopupHtml(pin: StoreMapPinItem): string {
  const summary = formatOpeningStatusSummary(
    {
      isOpen: pin.isOpen,
      hasOpeningHours: pin.hasOpeningHours,
      closesAt: pin.closesAt,
      nextOpening: pin.nextOpening,
    },
    (key, params) => t(key, params ?? {}),
  )

  const badgeStyle =
    summary.tone === 'open'
      ? 'background:#E8F5EC;color:#146C2E;'
      : summary.tone === 'closed'
        ? 'background:#FEF2F2;color:#991B1B;'
        : 'background:#F3F4F6;color:#525252;'

  return `
    <div style="min-width:210px;max-width:260px;">
      <p style="margin:0 0 4px;font-weight:800;font-size:14px;color:#1A1A1A;line-height:1.3;">
        ${escapeHtml(pin.name)}
      </p>
      <p style="margin:0 0 8px;font-size:12px;color:#525252;line-height:1.4;">
        ${escapeHtml(pin.formattedAddress)}
      </p>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:10px;">
        <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;${badgeStyle}">
          ${escapeHtml(summary.badgeLabel)}
        </span>
        ${
          summary.detailLabel
            ? `<span style="font-size:11px;font-weight:600;color:#525252;">${escapeHtml(summary.detailLabel)}</span>`
            : ''
        }
      </div>
      <button
        type="button"
        data-open-store-id="${escapeHtml(pin.storeId)}"
        style="width:100%;cursor:pointer;border:none;border-radius:8px;background:#FDC513;color:#1A1A1A;font-weight:700;font-size:12px;padding:7px 10px;"
      >
        ${escapeHtml(t('map.openDetails'))}
      </button>
    </div>
  `
}

function renderMarkers(fitView: boolean) {
  if (!leafletRef || !mapInstance || !markersLayer) return

  isRenderingMarkers = true
  markersLayer.clearLayers()
  markerById.clear()

  const coords: Array<[number, number]> = []

  for (const pin of props.pins) {
    const isSelected = pin.storeId === props.selectedStoreId
    const marker = leafletRef.marker([pin.latitude, pin.longitude], {
      icon: createPinIcon(pin.isOpen, isSelected),
      title: pin.name,
    })

    marker.bindPopup(buildPopupHtml(pin))
    marker.on('popupopen', (event) => {
      if (!isRenderingMarkers && props.selectedStoreId !== pin.storeId) {
        internalSelectionId = pin.storeId
        emit('focusStore', pin.storeId)
      }
      const popupEl = event.popup.getElement()
      const btn = popupEl?.querySelector<HTMLButtonElement>('[data-open-store-id]')
      if (btn) {
        btn.onclick = () => emit('selectStore', pin.storeId)
      }
    })
    marker.on('popupclose', () => {
      if (!isRenderingMarkers && props.selectedStoreId === pin.storeId) {
        emit('clearSelection')
      }
    })

    markersLayer.addLayer(marker)
    markerById.set(pin.storeId, { marker, pin })
    coords.push([pin.latitude, pin.longitude])
  }

  isRenderingMarkers = false

  if (fitView) {
    fitBoundsToPins(coords)
  }
}

function handleResetView() {
  mapInstance?.closePopup()
  if (props.selectedStoreId) {
    emit('clearSelection')
  }
  fitBoundsToPins()
}

function fitBoundsToPins(coords?: Array<[number, number]>) {
  if (!leafletRef || !mapInstance) return
  const points =
    coords ?? props.pins.map((pin): [number, number] => [pin.latitude, pin.longitude])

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

function handleZoomIn() {
  mapInstance?.zoomIn()
}

function handleZoomOut() {
  mapInstance?.zoomOut()
}

onMounted(async () => {
  await nextTick()
  const container = mapContainerRef.value
  if (!container) return

  try {
    const leafletLib = (
      typeof L?.map === 'function'
        ? L
        : (window as unknown as { L?: typeof L }).L
    ) as typeof L | undefined

    if (!leafletLib) {
      throw new Error('Leaflet library failed to initialize')
    }
    leafletRef = leafletLib

    // Prevent Leaflet's internal container.focus() calls from scrolling the page when the map is partially below the fold
    const nativeFocus = container.focus.bind(container)
    container.focus = (options?: FocusOptions) => {
      nativeFocus({ preventScroll: true, ...options })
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
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: NL_MAX_ZOOM,
      })
      .addTo(mapInstance)

    // Attach global L for leaflet.markercluster UMD plugin, falling back cleanly to LayerGroup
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

    renderMarkers(true)
    syncZoomAvailability()
    isReady.value = true

    if (props.selectedStoreId) {
      focusSelectedPin(props.selectedStoreId)
    }
  } catch (err) {
    console.error('[StoreMap] Failed to initialize Leaflet map:', err)
  }
})

function bindPopupAction(marker: L.Marker, storeId: string) {
  const popupEl = marker.getPopup()?.getElement()
  const btn = popupEl?.querySelector<HTMLButtonElement>('[data-open-store-id]')
  if (btn) {
    btn.onclick = () => emit('selectStore', storeId)
  }
}

function updateMarkersInPlace() {
  if (!leafletRef || !mapInstance || !markersLayer) return

  for (const pin of props.pins) {
    const entry = markerById.get(pin.storeId)
    if (!entry) continue

    const statusChanged =
      entry.pin.isOpen !== pin.isOpen ||
      entry.pin.closesAt !== pin.closesAt ||
      entry.pin.nextOpening?.relation !== pin.nextOpening?.relation ||
      entry.pin.nextOpening?.opensAt !== pin.nextOpening?.opensAt ||
      entry.pin.nextOpening?.dayOfWeek !== pin.nextOpening?.dayOfWeek

    entry.pin = pin

    if (statusChanged) {
      const icon = createPinIcon(pin.isOpen, pin.storeId === props.selectedStoreId)
      if (icon) {
        entry.marker.setIcon(icon)
      }
      entry.marker.setPopupContent(buildPopupHtml(pin))
      if (entry.marker.isPopupOpen()) {
        bindPopupAction(entry.marker, pin.storeId)
      }
    }
  }
}

const pinStructureSignature = computed(() =>
  props.pins.map((pin) => pin.storeId).join(','),
)

watch(pinStructureSignature, () => {
  renderMarkers(true)
})

watch(
  () => props.pins,
  () => {
    updateMarkersInPlace()
  },
)

watch(
  () => props.selectedStoreId,
  (nextId, prevId) => {
    if (prevId) {
      const prevEntry = markerById.get(prevId)
      const icon = prevEntry ? createPinIcon(prevEntry.pin.isOpen, false) : undefined
      if (prevEntry && icon) {
        prevEntry.marker.setIcon(icon)
      }
    }
    if (nextId) {
      const nextEntry = markerById.get(nextId)
      const icon = nextEntry ? createPinIcon(nextEntry.pin.isOpen, true) : undefined
      if (nextEntry && icon) {
        nextEntry.marker.setIcon(icon)
      }
      if (nextId !== internalSelectionId) {
        focusSelectedPin(nextId)
      }
    }
    internalSelectionId = null
  },
)

onBeforeUnmount(() => {
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }
  markersLayer = null
  markerById.clear()
})
</script>

<template>
  <section
    :aria-label="t('a11y.storeMapRegion')"
    class="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-xs"
  >
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5 text-xs">
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-bold text-[#1A1A1A]">
          {{ t('map.pinsShown', pins.length) }}
        </span>
        <span v-if="omittedCount > 0" class="text-[#525252]">
          · {{ t('map.excludedNote', omittedCount) }}
        </span>
      </div>

      <button
        type="button"
        class="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1 text-xs font-bold text-[#1A1A1A] transition-colors hover:border-[#1A1A1A]"
        @click="handleResetView"
      >
        <LocateFixed class="h-3.5 w-3.5" aria-hidden="true" />
        <span>{{ t('map.resetBounds') }}</span>
      </button>
    </div>

    <div class="relative w-full" :class="heightClass || 'h-[520px]'">
      <div
        v-if="!isReady"
        class="absolute inset-0 z-20 flex items-center justify-center bg-[#F5F5F5] text-sm font-semibold text-[#525252]"
      >
        {{ t('map.loadingMap') }}
      </div>

      <!-- Isolate Leaflet's internal z-index panes (400-1000) so controls & header stay cleanly layered -->
      <div ref="mapContainerRef" class="isolate z-0 h-full w-full" />

      <!-- Native accessible zoom controls (prevents Leaflet's <a href="#"> & focus-scroll jumps) -->
      <div
        v-if="isReady"
        class="absolute left-3 top-3 z-10 flex flex-col overflow-hidden rounded-xl border border-[#1A1A1A]/20 bg-white shadow-md"
      >
        <button
          type="button"
          :aria-label="t('map.zoomIn')"
          :disabled="!canZoomIn"
          class="inline-flex h-10 w-10 cursor-pointer items-center justify-center border-b border-[#E5E5E5] bg-white text-[#1A1A1A] transition-colors hover:bg-[#FEF8E1] disabled:cursor-not-allowed disabled:opacity-40"
          @click="handleZoomIn"
        >
          <Plus class="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          :aria-label="t('map.zoomOut')"
          :disabled="!canZoomOut"
          class="inline-flex h-10 w-10 cursor-pointer items-center justify-center bg-white text-[#1A1A1A] transition-colors hover:bg-[#FEF8E1] disabled:cursor-not-allowed disabled:opacity-40"
          @click="handleZoomOut"
        >
          <Minus class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>
</template>
