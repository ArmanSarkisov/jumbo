<script setup lang="ts">
import type { BooleanFilterKey, StoreLocatorState } from '~/composables/useStoreFilters'
import type { LocationType, LocationTypeCount } from '~/graphql/generated/graphql'

defineProps<{
  searchDraft: string
  state: StoreLocatorState
  activeFilterCount: number
  totalStores?: number
  openNowCount?: number
  locationTypes?: readonly LocationTypeCount[]
}>()

const emit = defineEmits<{
  'update:searchDraft': [value: string]
  submitSearch: [query: string]
  selectCity: [city: string]
  selectStore: [storeId: string, label: string]
  clearSearch: []
  toggleFilter: [key: BooleanFilterKey]
  changeLocationType: [value: LocationType | '']
  clearCity: []
  resetFilters: []
}>()

const { t } = useI18n()
</script>

<template>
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
        {{ t('hero.subtitle', { count: totalStores ?? 806 }) }}
      </p>
    </div>

    <div class="mt-5 rounded-2xl bg-white/95 p-4 shadow-md backdrop-blur-xs sm:p-5">
      <StoreSearchAutocomplete
        :model-value="searchDraft"
        @update:model-value="emit('update:searchDraft', $event)"
        @submit="emit('submitSearch', $event)"
        @select-city="emit('selectCity', $event)"
        @select-store="(storeId, label) => emit('selectStore', storeId, label)"
        @clear="emit('clearSearch')"
      />

      <div class="mt-4 border-t border-[#EFEFEF] pt-4">
        <StoreFilterBar
          :state="state"
          :active-filter-count="activeFilterCount"
          :open-now-count="openNowCount"
          :location-types="locationTypes"
          @toggle="emit('toggleFilter', $event)"
          @change-location-type="emit('changeLocationType', $event)"
          @clear-city="emit('clearCity')"
          @reset="emit('resetFilters')"
        />
      </div>
    </div>
  </section>
</template>
