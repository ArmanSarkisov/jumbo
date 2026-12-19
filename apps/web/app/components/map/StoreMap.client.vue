<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import L from 'leaflet'
import { AlertTriangle, RotateCcw } from 'lucide-vue-next'
import type { StoreMapPinItem } from '~/utils/liveStoreStatus'

export type { StoreMapPinItem }

const props = defineProps<{
  pins: readonly StoreMapPinItem[]
  filterKey: string
  totalMatchingCount: number
  selectedStoreId?: string | null
  heightClass?: string
  error?: Error | null
}>()

const emit = defineEmits<{
  selectStore: [storeId: string]
  focusStore: [storeId: string]
  clearSelection: []
  retry: []
}>()

const { t } = useI18n()
const mapContainerRef = ref<HTMLElement | null>(null)

const omittedCount = computed(() =>
  Math.max(0, props.totalMatchingCount - props.pins.length),
)

const { isReady, canZoomIn, canZoomOut, zoomIn, zoomOut, resetView } = useLeafletMap({
  leaflet: L,
  containerRef: mapContainerRef,
  pins: toRef(props, 'pins'),
  filterKey: toRef(props, 'filterKey'),
  selectedStoreId: toRef(props, 'selectedStoreId'),
  translate: (key, params) => t(key, params ?? {}),
  onSelectStore: (storeId) => emit('selectStore', storeId),
  onFocusStore: (storeId) => emit('focusStore', storeId),
  onClearSelection: () => emit('clearSelection'),
})
</script>

<template>
  <section
    :aria-label="t('a11y.storeMapRegion')"
    class="overflow-hidden rounded-2xl border border-jumbo-border bg-white shadow-xs"
  >
    <MapHeaderBar
      :pins-count="pins.length"
      :omitted-count="omittedCount"
      @reset-view="resetView"
    />

    <div
      v-if="error"
      role="alert"
      class="flex items-center justify-between gap-3 border-b border-[#FECACA] bg-jumbo-closed-bg px-4 py-2.5 text-xs font-semibold text-jumbo-closed"
    >
      <span class="flex items-center gap-2">
        <AlertTriangle class="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{{ t('map.errorTitle') }}</span>
      </span>
      <Button variant="outline" size="xs" @click="emit('retry')">
        <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
        <span>{{ t('states.retry') }}</span>
      </Button>
    </div>

    <div class="relative w-full" :class="heightClass || 'h-[520px]'">
      <div
        v-if="!isReady"
        class="absolute inset-0 z-20 flex items-center justify-center bg-jumbo-surface text-sm font-semibold text-jumbo-muted"
      >
        {{ t('map.loadingMap') }}
      </div>

      <!-- Isolate Leaflet's internal z-index panes (400-1000) so controls & header stay cleanly layered -->
      <div ref="mapContainerRef" class="isolate z-0 h-full w-full" />

      <MapZoomControls
        v-if="isReady"
        :can-zoom-in="canZoomIn"
        :can-zoom-out="canZoomOut"
        @zoom-in="zoomIn"
        @zoom-out="zoomOut"
      />
    </div>
  </section>
</template>
