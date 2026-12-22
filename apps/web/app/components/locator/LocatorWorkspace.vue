<script setup lang="ts">
import type { StoreCardItem, StoreMapPinItem } from '~/utils/liveStoreStatus'
import type { ViewMode } from '~/utils/preferences'

export interface PaginationSummary {
  page: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
}

const props = defineProps<{
  view: ViewMode
  showMap: boolean
  shouldLoadMap: boolean
  stores: readonly StoreCardItem[]
  pending: boolean
  error: Error | null
  pagination: PaginationSummary | null
  mapPins: readonly StoreMapPinItem[]
  mapPinsError: Error | null
  mapFilterKey: string
  totalCount: number
  selectedStoreId: string | null
}>()

const emit = defineEmits<{
  openDetails: [store: StoreCardItem]
  openDetailsById: [storeId: string]
  focusOnMap: [store: StoreCardItem]
  focusMapPin: [storeId: string]
  clearMapSelection: []
  changePage: [page: number]
  retry: []
  retryMapPins: []
  resetFilters: []
}>()

const { t } = useI18n()

const gridColumnsClass = computed(() =>
  props.view === 'split'
    ? 'grid-cols-1 md:grid-cols-2'
    : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
)
</script>

<template>
  <div
    class="mt-5 grid gap-6"
    :class="view === 'split' ? 'lg:grid-cols-12 lg:items-start' : 'grid-cols-1'"
  >
    <div
      v-if="view !== 'map'"
      :class="view === 'split' ? 'lg:col-span-7' : 'col-span-1'"
    >
      <StoreGrid
        :stores="stores"
        :pending="pending"
        :error="error"
        :selected-store-id="showMap ? selectedStoreId : null"
        :columns-class="gridColumnsClass"
        @open-details="emit('openDetails', $event)"
        @focus-on-map="emit('focusOnMap', $event)"
        @retry="emit('retry')"
        @reset-filters="emit('resetFilters')"
      />

      <StorePagination
        v-if="pagination && !error"
        :page="pagination.page"
        :total-pages="pagination.totalPages"
        :has-previous-page="pagination.hasPreviousPage"
        :has-next-page="pagination.hasNextPage"
        @change-page="emit('changePage', $event)"
      />
    </div>

    <div
      v-if="showMap"
      :class="
        view === 'split'
          ? 'hidden lg:sticky lg:top-20 lg:col-span-5 lg:block'
          : 'col-span-1'
      "
    >
      <ClientOnly>
        <LazyStoreMap
          v-if="shouldLoadMap"
          :pins="mapPins"
          :filter-key="mapFilterKey"
          :total-matching-count="totalCount"
          :selected-store-id="selectedStoreId"
          :error="mapPinsError"
          :height-class="view === 'map' ? 'h-[620px]' : 'h-[480px] lg:h-[620px]'"
          @select-store="emit('openDetailsById', $event)"
          @focus-store="emit('focusMapPin', $event)"
          @clear-selection="emit('clearMapSelection')"
          @retry="emit('retryMapPins')"
        />
        <template #fallback>
          <div
            class="flex h-[480px] items-center justify-center rounded-2xl border border-jumbo-border bg-white text-sm font-semibold text-jumbo-muted"
          >
            {{ t('map.loadingMap') }}
          </div>
        </template>
      </ClientOnly>
    </div>
  </div>
</template>
