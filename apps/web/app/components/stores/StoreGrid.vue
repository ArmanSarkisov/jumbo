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
  <Card
    v-if="error"
    role="alert"
    variant="error"
    padding="lg"
    class="text-center"
  >
    <div class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FEE2E2] text-jumbo-closed">
      <AlertTriangle class="h-6 w-6" aria-hidden="true" />
    </div>
    <h2 class="text-lg font-extrabold text-jumbo-ink">
      {{ t('states.errorTitle') }}
    </h2>
    <p class="mx-auto mt-1.5 max-w-md text-sm text-jumbo-muted">
      {{ t('states.errorDescription') }}
    </p>
    <Button
      variant="dark"
      class="mt-5 min-h-11 px-5 text-sm"
      @click="emit('retry')"
    >
      <RefreshCw class="h-4 w-4" aria-hidden="true" />
      <span>{{ t('states.retry') }}</span>
    </Button>
  </Card>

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
  <Card
    v-else-if="stores.length === 0"
    padding="lg"
    class="text-center"
  >
    <div class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-jumbo-yellow-soft text-jumbo-ink">
      <SearchX class="h-6 w-6" aria-hidden="true" />
    </div>
    <h2 class="text-lg font-extrabold text-jumbo-ink">
      {{ t('states.emptyTitle') }}
    </h2>
    <p class="mx-auto mt-1.5 max-w-md text-sm text-jumbo-muted">
      {{ t('states.emptyDescription') }}
    </p>
    <Button
      variant="primary"
      class="mt-5 min-h-11 px-5 text-sm"
      @click="emit('resetFilters')"
    >
      <RotateCcw class="h-4 w-4" aria-hidden="true" />
      <span>{{ t('filters.reset') }}</span>
    </Button>
  </Card>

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
