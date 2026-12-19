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
import type { StoreCardItem } from '~/utils/liveStoreStatus'
import { toSafeExternalUrl } from '~/utils/safeUrl'

export type { StoreCardItem }

const props = defineProps<{
  store: StoreCardItem
  isSelected?: boolean
}>()

const emit = defineEmits<{
  openDetails: [store: StoreCardItem]
  focusOnMap: [store: StoreCardItem]
}>()

const { t } = useI18n()

const safeWebsiteUrl = computed(() => toSafeExternalUrl(props.store.websiteUrl))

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
  <Card
    as="article"
    :data-store-id="store.storeId"
    :selected="isSelected"
    interactive
    class="group flex h-full flex-col justify-between"
  >
    <div>
      <!-- Top row: location type & store number -->
      <div class="mb-2 flex items-center justify-between gap-2">
        <Badge variant="brand" size="xs" shape="rounded" class="tracking-wide">
          {{ t(`locationTypes.${store.facilities.locationType}`) }}
        </Badge>
        <span class="text-xs font-medium text-jumbo-muted">
          #{{ store.storeId }}
        </span>
      </div>

      <!-- Store Name -->
      <h2 class="text-lg font-extrabold leading-snug tracking-tight text-jumbo-ink">
        {{ store.name }}
      </h2>

      <!-- Open / Closed & Next Opening Time -->
      <div class="mt-2.5">
        <StoreStatusBadge :status="store.openingStatus" />
      </div>

      <!-- Address -->
      <address class="mt-3 flex items-start gap-2 text-sm not-italic text-jumbo-muted">
        <MapPin class="mt-0.5 h-4 w-4 shrink-0 text-jumbo-ink/70" aria-hidden="true" />
        <span>
          <span class="block font-medium text-jumbo-ink">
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
        <Badge
          v-for="chip in visibleChips"
          :key="chip.key"
          as="li"
          variant="neutral"
        >
          <component :is="chip.icon" class="h-3 w-3 text-jumbo-muted" aria-hidden="true" />
          <span>{{ chip.label }}</span>
        </Badge>
        <Badge v-if="extraChipsCount > 0" as="li" variant="muted">
          {{ t('card.moreFacilities', { count: extraChipsCount }) }}
        </Badge>
      </ul>
    </div>

    <!-- Card Actions -->
    <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-[#F0F0F0] pt-4">
      <Button
        variant="primary"
        class="flex-1"
        @click="emit('openDetails', store)"
      >
        <Info class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {{ t('card.details') }}
          <span class="visually-hidden"> {{ store.name }}</span>
        </span>
      </Button>

      <Button
        v-if="store.coordinates"
        variant="outline"
        @click="emit('focusOnMap', store)"
      >
        <MapPin class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {{ t('card.showOnMap') }}
          <span class="visually-hidden"> {{ store.name }}</span>
        </span>
      </Button>

      <Button
        v-if="safeWebsiteUrl"
        variant="outline"
        :href="safeWebsiteUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span>
          {{ t('card.visitWebsite') }}
          <span class="visually-hidden">
            {{ store.name }} {{ t('a11y.opensInNewTab') }}
          </span>
        </span>
        <ExternalLink class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </Button>
      <span
        v-else
        class="inline-flex min-h-10 items-center rounded-xl bg-jumbo-surface px-3 py-2 text-xs font-medium text-jumbo-muted"
      >
        {{ t('card.websiteUnavailable') }}
      </span>
    </div>
  </Card>
</template>
