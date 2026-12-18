<script setup lang="ts">
import { AlertTriangle, RefreshCw, RotateCcw, SearchX } from 'lucide-vue-next'
import type { StoreCardItem } from './StoreCard.vue'

defineProps<{
  stores: readonly StoreCardItem[]
  pending: boolean
  error: Error | null
  selectedStoreId?: string | null
  columnsClass?: string
}>()

const emit = defineEmits<{
  openDetails: [store: StoreCardItem]
  focusOnMap: [store: StoreCardItem]
  retry: []
  resetFilters: []
}>()

const { t } = useI18n()
</script>

<template>
  <!-- Error State -->
  <div
    v-if="error"
    role="alert"
    class="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-8 text-center"
  >
    <div class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B]">
      <AlertTriangle class="h-6 w-6" aria-hidden="true" />
    </div>
    <h2 class="text-lg font-extrabold text-[#1A1A1A]">
      {{ t('states.errorTitle') }}
    </h2>
    <p class="mx-auto mt-1.5 max-w-md text-sm text-[#525252]">
      {{ t('states.errorDescription') }}
    </p>
    <button
      type="button"
      class="mt-5 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#1A1A1A] px-5 py-2.5 text-sm font-bold text-[#FDC513] transition-colors hover:bg-[#2C2C2C]"
      @click="emit('retry')"
    >
      <RefreshCw class="h-4 w-4" aria-hidden="true" />
      <span>{{ t('states.retry') }}</span>
    </button>
  </div>

  <!-- Loading Skeletons -->
  <div
    v-else-if="pending && stores.length === 0"
    :aria-label="t('a11y.loadingStores')"
    aria-busy="true"
  >
    <progress class="visually-hidden">{{ t('a11y.loadingStores') }}</progress>
    <div class="grid gap-4" :class="columnsClass || 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'">
      <StoreCardSkeleton v-for="n in 6" :key="n" />
    </div>
  </div>

  <!-- Empty State -->
  <div
    v-else-if="stores.length === 0"
    class="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center"
  >
    <div class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF8E1] text-[#1A1A1A]">
      <SearchX class="h-6 w-6" aria-hidden="true" />
    </div>
    <h2 class="text-lg font-extrabold text-[#1A1A1A]">
      {{ t('states.emptyTitle') }}
    </h2>
    <p class="mx-auto mt-1.5 max-w-md text-sm text-[#525252]">
      {{ t('states.emptyDescription') }}
    </p>
    <button
      type="button"
      class="mt-5 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#FDC513] px-5 py-2.5 text-sm font-bold text-[#1A1A1A] transition-colors hover:bg-[#EAB308]"
      @click="emit('resetFilters')"
    >
      <RotateCcw class="h-4 w-4" aria-hidden="true" />
      <span>{{ t('filters.reset') }}</span>
    </button>
  </div>

  <!-- Populated Store Grid -->
  <div v-else :aria-busy="pending" :class="{ 'opacity-65 transition-opacity': pending }">
    <ul
      role="list"
      class="grid gap-4"
      :class="columnsClass || 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'"
    >
      <li v-for="store in stores" :key="store.storeId" class="h-full">
        <StoreCard
          :store="store"
          :is-selected="selectedStoreId === store.storeId"
          @open-details="emit('openDetails', $event)"
          @focus-on-map="emit('focusOnMap', $event)"
        />
      </li>
    </ul>
  </div>
</template>
