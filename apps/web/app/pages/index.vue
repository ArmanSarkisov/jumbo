<script setup lang="ts">
import type { BooleanFilterKey } from '~/composables/useStoreFilters'
import type { LocationType } from '~/graphql/generated/graphql'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

const { state, graphqlFilter, activeFilterCount, updateQuery, setPageSize, setView, resetFilters } =
  useStoreFilters()

const searchDraft = ref(state.value.query)
watch(
  () => state.value.query,
  (next) => {
    searchDraft.value = next
  },
)

const selectedStoreId = ref<string | null>(null)
const showMap = computed(() => state.value.view === 'split' || state.value.view === 'map')

const {
  ready,
  storesQueryKey,
  storeConnection,
  facets,
  stores,
  storesPending,
  storesError,
  mapPins,
  detailStore,
  effectiveOpenNowCount,
  totalCount,
  rangeFrom,
  rangeTo,
  isOffline,
  openStoreDetails,
  openStoreDetailsById,
  closeStoreDetails,
  retry,
} = useStoreLocatorData({ state, graphqlFilter, showMap })

const { announcement: liveAnnouncement } = useResultsAnnouncement({
  totalCount,
  rangeFrom,
  rangeTo,
  pending: storesPending,
})

await ready

watch(showMap, (mapVisible) => {
  if (!mapVisible) {
    selectedStoreId.value = null
  }
})

watch(storesQueryKey, () => {
  selectedStoreId.value = null
})

function handleSearchSubmit(query: string) {
  updateQuery({ query, city: '' }, true)
}

function handleSelectCity(city: string) {
  searchDraft.value = ''
  updateQuery({ city, query: '' }, true)
}

async function handleSelectSuggestedStore(storeId: string, label: string) {
  await updateQuery({ query: label, city: '' }, true)
  await openStoreDetailsById(storeId)
}

function handleToggleFilter(key: BooleanFilterKey) {
  updateQuery({ [key]: !state.value[key] }, true)
}

function handleLocationTypeChange(value: LocationType | '') {
  updateQuery({ locationType: value }, true)
}

function handlePageChange(nextPage: number) {
  updateQuery({ page: nextPage }, false)
  if (import.meta.client) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function handleFocusOnMap(store: StoreCardItem) {
  selectedStoreId.value = store.storeId
  if (!showMap.value) {
    setView('split')
  }
}

function handleMapPinFocus(storeId: string) {
  selectedStoreId.value = storeId
  if (import.meta.client && state.value.view === 'split') {
    nextTick(() => {
      const card = document.querySelector<HTMLElement>(
        `article[data-store-id="${CSS.escape(storeId)}"]`,
      )
      card?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }
}
</script>

<template>
  <main class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
    <OfflineBanner :visible="isOffline" />

    <LocatorHero
      v-model:search-draft="searchDraft"
      :state="state"
      :active-filter-count="activeFilterCount"
      :total-stores="facets?.totalStores"
      :open-now-count="effectiveOpenNowCount"
      :location-types="facets?.locationTypes"
      @submit-search="handleSearchSubmit"
      @select-city="handleSelectCity"
      @select-store="handleSelectSuggestedStore"
      @clear-search="updateQuery({ query: '' }, true)"
      @toggle-filter="handleToggleFilter"
      @change-location-type="handleLocationTypeChange"
      @clear-city="updateQuery({ city: '' }, true)"
      @reset-filters="resetFilters"
    />

    <p aria-live="polite" aria-atomic="true" class="visually-hidden">
      {{ liveAnnouncement }}
    </p>

    <ResultsToolbar
      :total-count="totalCount"
      :range-from="rangeFrom"
      :range-to="rangeTo"
      :pending="storesPending"
      :open-now-count="effectiveOpenNowCount"
      :active-filter-count="activeFilterCount"
      :page-size="state.pageSize"
      :view="state.view"
      @change-page-size="setPageSize"
      @change-view="setView"
    />

    <LocatorWorkspace
      :view="state.view"
      :show-map="showMap"
      :stores="stores"
      :pending="storesPending"
      :error="storesError ?? null"
      :pagination="storeConnection"
      :map-pins="mapPins"
      :total-count="totalCount"
      :selected-store-id="selectedStoreId"
      @open-details="openStoreDetails"
      @open-details-by-id="openStoreDetailsById"
      @focus-on-map="handleFocusOnMap"
      @focus-map-pin="handleMapPinFocus"
      @clear-map-selection="selectedStoreId = null"
      @change-page="handlePageChange"
      @retry="retry"
      @reset-filters="resetFilters"
    />

    <StoreDetailDialog
      :store="detailStore"
      @close="closeStoreDetails"
      @focus-on-map="handleFocusOnMap"
    />
  </main>
</template>
