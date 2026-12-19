<script setup lang="ts">
import L from 'leaflet'
import type { StoreMapPinItem } from '~/utils/liveStoreStatus'

export type { StoreMapPinItem }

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

const omittedCount = computed(() =>
  Math.max(0, props.totalMatchingCount - props.pins.length),
)

const { isReady, canZoomIn, canZoomOut, zoomIn, zoomOut, resetView } = useLeafletMap({
  leaflet: L,
  containerRef: mapContainerRef,
  pins: toRef(props, 'pins'),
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
    class="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-xs"
  >
    <MapHeaderBar
      :pins-count="pins.length"
      :omitted-count="omittedCount"
      @reset-view="resetView"
    />

    <div class="relative w-full" :class="heightClass || 'h-[520px]'">
      <div
        v-if="!isReady"
        class="absolute inset-0 z-20 flex items-center justify-center bg-[#F5F5F5] text-sm font-semibold text-[#525252]"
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
