<script setup lang="ts">
import { Columns2, LayoutGrid, Map as MapIcon } from 'lucide-vue-next'
import type { StoreCardItem } from '~/components/stores/StoreCard.vue'
import type { ViewMode } from '~/utils/preferences'
import {
  GetStoreByIdDocument,
  GetStoreMapPinsDocument,
  GetStoresDocument,
  type GetStoreMapPinsQuery,
  type LocationType,
} from '~/graphql/generated/graphql'

const { t } = useI18n()
const { execute } = useGraphqlClient()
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
const detailStore = ref<StoreCardItem | null>(null)
const pageSizeSelectId = useId()

const storesQueryKey = computed(() =>
  JSON.stringify({
    filter: graphqlFilter.value,
    page: state.value.page,
    pageSize: state.value.pageSize,
    at: state.value.at,
  }),
)

const {
  data: storesPayload,
  pending: storesPending,
  error: storesError,
  refresh: refreshStores,
} = await useAsyncData(
  () => `stores:${storesQueryKey.value}`,
  () =>
    execute(GetStoresDocument, {
      filter: graphqlFilter.value,
      page: state.value.page,
      pageSize: state.value.pageSize,
      at: state.value.at,
    }),
  {
    watch: [storesQueryKey],
  },
)

const showMap = computed(() => state.value.view === 'split' || state.value.view === 'map')

const mapPinsQueryKey = computed(() =>
  JSON.stringify({
    filter: graphqlFilter.value,
    at: state.value.at,
  }),
)

const { data: mapPinsPayload, refresh: refreshMapPins } = useAsyncData(
  () => `pins:${mapPinsQueryKey.value}`,
  async (): Promise<GetStoreMapPinsQuery> => {
    if (!showMap.value) {
      return { storeMapPins: [] }
    }
    return execute(GetStoreMapPinsDocument, {
      filter: graphqlFilter.value,
      at: state.value.at,
    })
  },
  {
    server: false,
    lazy: true,
    watch: [mapPinsQueryKey, showMap],
  },
)

const storeConnection = computed(() => storesPayload.value?.stores ?? null)
const facets = computed(() => storesPayload.value?.storeFilterFacets ?? null)
const stores = computed(() => storeConnection.value?.items ?? [])
const mapPins = computed(() => mapPinsPayload.value?.storeMapPins ?? [])

const totalCount = computed(() => storeConnection.value?.totalCount ?? 0)
const rangeFrom = computed(() =>
  totalCount.value === 0 ? 0 : (state.value.page - 1) * state.value.pageSize + 1,
)
const rangeTo = computed(() =>
  Math.min(totalCount.value, rangeFrom.value + stores.value.length - 1),
)

// Live region announcement (debounced to avoid speech spam while filters change rapidly)
const liveAnnouncement = ref('')
let announcementTimer: ReturnType<typeof setTimeout> | null = null

watch(
  [totalCount, rangeFrom, rangeTo, storesPending],
  ([total, from, to, isPending]) => {
    if (isPending) return
    if (announcementTimer) clearTimeout(announcementTimer)
    announcementTimer = setTimeout(() => {
      liveAnnouncement.value =
        total === 0
          ? t('a11y.noResultsAnnouncement')
          : t('a11y.resultsSummary', { from, to, total })
    }, 220)
  },
)

// Periodic live refresh of open/closed status every 60s when clock is not pinned via `?at=`
let clockInterval: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  clockInterval = setInterval(() => {
    if (!state.value.at && document.visibilityState === 'visible') {
      refreshStores()
      if (showMap.value) refreshMapPins()
    }
  }, 60_000)
})

onBeforeUnmount(() => {
  if (announcementTimer) clearTimeout(announcementTimer)
  if (clockInterval) clearInterval(clockInterval)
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

function handleClearSearch() {
  updateQuery({ query: '' }, true)
}

function handleToggleFilter(
  key:
    | 'openNow'
    | 'freeParking'
    | 'homeDelivery'
    | 'collection'
    | 'selfScan'
    | 'wifi'
    | 'flowers'
    | 'liquorService',
) {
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

function handlePageSizeChange(event: Event) {
  const select = event.target as HTMLSelectElement
  const nextSize = Number.parseInt(select.value, 10)
  setPageSize(nextSize)
}

function handleViewChange(view: ViewMode) {
  setView(view)
}

watch(showMap, (mapVisible) => {
  if (!mapVisible) {
    selectedStoreId.value = null
  }
})

watch(storesQueryKey, () => {
  selectedStoreId.value = null
})

function openStoreDetails(store: StoreCardItem) {
  detailStore.value = store
}

async function openStoreDetailsById(storeId: string) {
  const localMatch = stores.value.find((item) => item.storeId === storeId)
  if (localMatch) {
    detailStore.value = localMatch
    return
  }

  try {
    const result = await execute(GetStoreByIdDocument, {
      storeId,
      at: state.value.at,
    })
    if (result.store) {
      detailStore.value = result.store
    }
  } catch {
    // Fallback silently if store lookup fails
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

function handleRetry() {
  refreshStores()
  if (showMap.value) {
    refreshMapPins()
  }
}

const gridColumnsClass = computed(() =>
  state.value.view === 'split'
    ? 'grid-cols-1 md:grid-cols-2'
    : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
)
</script>

<template>
  <main class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
    <!-- Hero Search & Filter Card -->
    <section
      aria-labelledby="main-heading"
      class="rounded-3xl border border-black/10 bg-gradient-to-br from-[#FDC513] via-[#FDC513] to-[#F7B900] p-5 shadow-sm sm:p-7"
    >
      <div class="max-w-3xl">
        <h1
          id="main-heading"
          tabindex="-1"
          class="text-2xl font-black tracking-tight text-[#1A1A1A] outline-none sm:text-3xl lg:text-4xl"
        >
          {{ t('hero.title') }}
        </h1>
        <p class="mt-2 text-sm font-medium text-[#1A1A1A]/85 sm:text-base">
          {{ t('hero.subtitle', { count: facets?.totalStores ?? 806 }) }}
        </p>
      </div>

      <div class="mt-5 rounded-2xl bg-white/95 p-4 shadow-md backdrop-blur-xs sm:p-5">
        <StoreSearchAutocomplete
          v-model="searchDraft"
          @submit="handleSearchSubmit"
          @select-city="handleSelectCity"
          @select-store="handleSelectSuggestedStore"
          @clear="handleClearSearch"
        />

        <div class="mt-4 border-t border-[#EFEFEF] pt-4">
          <StoreFilterBar
            :state="state"
            :active-filter-count="activeFilterCount"
            :open-now-count="facets?.openNowCount"
            :location-types="facets?.locationTypes"
            @toggle="handleToggleFilter"
            @change-location-type="handleLocationTypeChange"
            @clear-city="updateQuery({ city: '' }, true)"
            @reset="resetFilters"
          />
        </div>
      </div>
    </section>

    <!-- Live Region for Screen Readers -->
    <p aria-live="polite" aria-atomic="true" class="visually-hidden">
      {{ liveAnnouncement }}
    </p>

    <!-- Results Toolbar -->
    <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-baseline gap-2">
        <p class="text-sm font-bold text-[#1A1A1A]">
          <template v-if="totalCount === 1">
            {{ t('view.showingSingle') }}
          </template>
          <template v-else-if="totalCount > 1">
            {{ t('view.showingRange', { from: rangeFrom, to: rangeTo, total: totalCount }) }}
          </template>
          <template v-else-if="!storesPending">
            {{ t('states.emptyTitle') }}
          </template>
        </p>
        <span
          v-if="facets && activeFilterCount === 0"
          class="rounded-full bg-[#E8F5EC] px-2.5 py-0.5 text-xs font-bold text-[#146C2E]"
        >
          {{ t('view.openNowSummary', { count: facets.openNowCount }) }}
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <!-- Page Size Selector -->
        <div v-if="state.view !== 'map'" class="flex items-center gap-2">
          <label :for="pageSizeSelectId" class="text-xs font-semibold text-[#525252]">
            {{ t('view.perPage') }}
          </label>
          <select
            :id="pageSizeSelectId"
            :value="state.pageSize"
            class="min-h-9 cursor-pointer rounded-xl border border-[#D4D4D4] bg-white px-2.5 py-1 text-xs font-bold text-[#1A1A1A]"
            @change="handlePageSizeChange"
          >
            <option :value="12">12</option>
            <option :value="24">24</option>
            <option :value="48">48</option>
          </select>
        </div>

        <!-- View Mode Switcher -->
        <div
          role="group"
          :aria-label="t('a11y.viewModeSwitcher')"
          class="inline-flex items-center rounded-xl border border-[#D4D4D4] bg-white p-1"
        >
          <button
            type="button"
            :aria-pressed="state.view === 'list'"
            class="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors"
            :class="
              state.view === 'list'
                ? 'bg-[#1A1A1A] text-[#FDC513]'
                : 'text-[#1A1A1A] hover:bg-[#F5F5F5]'
            "
            @click="handleViewChange('list')"
          >
            <LayoutGrid class="h-3.5 w-3.5" aria-hidden="true" />
            <span>{{ t('view.list') }}</span>
          </button>

          <button
            type="button"
            :aria-pressed="state.view === 'split'"
            class="hidden min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors lg:inline-flex"
            :class="
              state.view === 'split'
                ? 'bg-[#1A1A1A] text-[#FDC513]'
                : 'text-[#1A1A1A] hover:bg-[#F5F5F5]'
            "
            @click="handleViewChange('split')"
          >
            <Columns2 class="h-3.5 w-3.5" aria-hidden="true" />
            <span>{{ t('view.split') }}</span>
          </button>

          <button
            type="button"
            :aria-pressed="state.view === 'map'"
            class="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-colors"
            :class="
              state.view === 'map'
                ? 'bg-[#1A1A1A] text-[#FDC513]'
                : 'text-[#1A1A1A] hover:bg-[#F5F5F5]'
            "
            @click="handleViewChange('map')"
          >
            <MapIcon class="h-3.5 w-3.5" aria-hidden="true" />
            <span>{{ t('view.map') }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Main Content: List, Split, or Map -->
    <div
      class="mt-5 grid gap-6"
      :class="state.view === 'split' ? 'lg:grid-cols-12 lg:items-start' : 'grid-cols-1'"
    >
      <!-- Store List + Pagination -->
      <div
        v-if="state.view !== 'map'"
        :class="state.view === 'split' ? 'lg:col-span-7' : 'col-span-1'"
      >
        <StoreGrid
          :stores="stores"
          :pending="storesPending"
          :error="storesError ?? null"
          :selected-store-id="showMap ? selectedStoreId : null"
          :columns-class="gridColumnsClass"
          @open-details="openStoreDetails"
          @focus-on-map="handleFocusOnMap"
          @retry="handleRetry"
          @reset-filters="resetFilters"
        />

        <StorePagination
          v-if="storeConnection && !storesError"
          :page="storeConnection.page"
          :total-pages="storeConnection.totalPages"
          :has-previous-page="storeConnection.hasPreviousPage"
          :has-next-page="storeConnection.hasNextPage"
          @change-page="handlePageChange"
        />
      </div>

      <!-- Interactive Map Panel -->
      <div
        v-if="showMap"
        :class="state.view === 'split' ? 'lg:sticky lg:top-20 lg:col-span-5' : 'col-span-1'"
      >
        <ClientOnly>
          <StoreMap
            :pins="mapPins"
            :total-matching-count="totalCount"
            :selected-store-id="selectedStoreId"
            :height-class="state.view === 'map' ? 'h-[620px]' : 'h-[480px] lg:h-[620px]'"
            @select-store="openStoreDetailsById"
            @focus-store="handleMapPinFocus"
            @clear-selection="selectedStoreId = null"
          />
          <template #fallback>
            <div
              class="flex h-[480px] items-center justify-center rounded-2xl border border-[#E5E5E5] bg-white text-sm font-semibold text-[#525252]"
            >
              {{ t('map.loadingMap') }}
            </div>
          </template>
        </ClientOnly>
      </div>
    </div>

    <!-- Accessible Native Store Detail Modal -->
    <StoreDetailDialog
      :store="detailStore"
      @close="detailStore = null"
      @focus-on-map="handleFocusOnMap"
    />
  </main>
</template>
