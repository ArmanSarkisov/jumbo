<script setup lang="ts">
import {
  Car,
  ExternalLink,
  Flower2,
  Info,
  MapPin,
  Package,
  ScanLine,
  Truck,
  Wifi,
  Wine,
} from 'lucide-vue-next'
import type { GetStoresQuery } from '~/graphql/generated/graphql'

export type StoreCardItem = GetStoresQuery['stores']['items'][number]

const props = defineProps<{
  store: StoreCardItem
  isSelected?: boolean
}>()

const emit = defineEmits<{
  openDetails: [store: StoreCardItem]
  focusOnMap: [store: StoreCardItem]
}>()

const { t } = useI18n()

const highlightChips = computed(() => {
  const chips: Array<{ key: string; label: string; icon: Component }> = []
  const f = props.store.facilities
  const c = props.store.commerce

  if (f.parking === 'FREE') {
    chips.push({ key: 'parking', label: t('parkingTypes.FREE'), icon: Car })
  }
  if (c.homeDelivery.available) {
    chips.push({ key: 'homeDelivery', label: t('filters.homeDelivery'), icon: Truck })
  }
  if (c.collection.available) {
    chips.push({ key: 'collection', label: t('filters.collection'), icon: Package })
  }
  if (f.selfScan) {
    chips.push({ key: 'selfScan', label: t('facilities.selfScan'), icon: ScanLine })
  }
  if (f.wifi) {
    chips.push({ key: 'wifi', label: t('facilities.wifi'), icon: Wifi })
  }
  if (f.flowers) {
    chips.push({ key: 'flowers', label: t('facilities.flowers'), icon: Flower2 })
  }
  if (f.liquorService) {
    chips.push({ key: 'liquorService', label: t('facilities.liquorService'), icon: Wine })
  }

  return chips
})

const visibleChips = computed(() => highlightChips.value.slice(0, 4))
const extraChipsCount = computed(() => Math.max(0, highlightChips.value.length - 4))
</script>

<template>
  <article
    :data-store-id="store.storeId"
    class="group flex h-full flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition-all hover:shadow-md"
    :class="
      isSelected
        ? 'border-[#1A1A1A] ring-2 ring-[#FDC513]'
        : 'border-[#E5E5E5] hover:border-[#1A1A1A]/30'
    "
  >
    <div>
      <!-- Top row: location type & store number -->
      <div class="mb-2 flex items-center justify-between gap-2">
        <span
          class="inline-flex items-center rounded-md bg-[#FEF8E1] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#1A1A1A]"
        >
          {{ t(`locationTypes.${store.facilities.locationType}`) }}
        </span>
        <span class="text-xs font-medium text-[#525252]">
          #{{ store.storeId }}
        </span>
      </div>

      <!-- Store Name -->
      <h2 class="text-lg font-extrabold leading-snug tracking-tight text-[#1A1A1A]">
        {{ store.name }}
      </h2>

      <!-- Open / Closed & Next Opening Time -->
      <div class="mt-2.5">
        <StoreStatusBadge :status="store.openingStatus" />
      </div>

      <!-- Address -->
      <address class="mt-3 flex items-start gap-2 text-sm not-italic text-[#525252]">
        <MapPin class="mt-0.5 h-4 w-4 shrink-0 text-[#1A1A1A]/70" aria-hidden="true" />
        <span>
          <span class="block font-medium text-[#1A1A1A]">
            {{ store.address.formattedStreet }}
          </span>
          <span class="block">
            {{ store.address.formattedPostalCode }} {{ store.address.displayCity }}
          </span>
        </span>
      </address>

      <!-- Highlight Facilities / Commerce -->
      <ul
        v-if="visibleChips.length > 0"
        role="list"
        class="mt-4 flex flex-wrap gap-1.5"
      >
        <li
          v-for="chip in visibleChips"
          :key="chip.key"
          class="inline-flex items-center gap-1 rounded-full bg-[#F5F5F5] px-2.5 py-1 text-xs font-medium text-[#1A1A1A]"
        >
          <component :is="chip.icon" class="h-3 w-3 text-[#525252]" aria-hidden="true" />
          <span>{{ chip.label }}</span>
        </li>
        <li
          v-if="extraChipsCount > 0"
          class="inline-flex items-center rounded-full bg-[#F5F5F5] px-2.5 py-1 text-xs font-semibold text-[#525252]"
        >
          {{ t('card.moreFacilities', { count: extraChipsCount }) }}
        </li>
      </ul>
    </div>

    <!-- Card Actions -->
    <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-[#F0F0F0] pt-4">
      <button
        type="button"
        class="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FDC513] px-3.5 py-2 text-xs font-bold text-[#1A1A1A] transition-colors hover:bg-[#EAB308]"
        @click="emit('openDetails', store)"
      >
        <Info class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {{ t('card.details') }}
          <span class="visually-hidden"> {{ store.name }}</span>
        </span>
      </button>

      <button
        v-if="store.coordinates"
        type="button"
        class="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-bold text-[#1A1A1A] transition-colors hover:border-[#1A1A1A] hover:bg-[#F5F5F5]"
        @click="emit('focusOnMap', store)"
      >
        <MapPin class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {{ t('card.showOnMap') }}
          <span class="visually-hidden"> {{ store.name }}</span>
        </span>
      </button>

      <a
        v-if="store.websiteUrl"
        :href="store.websiteUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#D4D4D4] bg-white px-3 py-2 text-xs font-bold text-[#1A1A1A] no-underline transition-colors hover:border-[#1A1A1A] hover:bg-[#F5F5F5]"
      >
        <span>
          {{ t('card.visitWebsite') }}
          <span class="visually-hidden">
            {{ store.name }} {{ t('a11y.opensInNewTab') }}
          </span>
        </span>
        <ExternalLink class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </a>
      <span
        v-else
        class="inline-flex min-h-10 items-center rounded-xl bg-[#F5F5F5] px-3 py-2 text-xs font-medium text-[#525252]"
      >
        {{ t('card.websiteUnavailable') }}
      </span>
    </div>
  </article>
</template>
