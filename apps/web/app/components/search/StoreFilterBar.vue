<script setup lang="ts">
import {
  Car,
  ChevronDown,
  Clock,
  Flower2,
  Package,
  RotateCcw,
  ScanLine,
  Truck,
  Wifi,
  Wine,
  X,
} from 'lucide-vue-next'
import type { StoreLocatorState } from '~/composables/useStoreFilters'
import type { LocationType, LocationTypeCount } from '~/graphql/generated/graphql'

const props = defineProps<{
  state: StoreLocatorState
  activeFilterCount: number
  openNowCount?: number
  locationTypes?: readonly LocationTypeCount[]
}>()

const emit = defineEmits<{
  toggle: [
    key:
      | 'openNow'
      | 'freeParking'
      | 'homeDelivery'
      | 'collection'
      | 'selfScan'
      | 'wifi'
      | 'flowers'
      | 'liquorService',
  ]
  changeLocationType: [value: LocationType | '']
  clearCity: []
  reset: []
}>()

const { t } = useI18n()
const locationTypeSelectId = useId()

const quickFilters = computed(() => [
  {
    key: 'openNow' as const,
    label: t('filters.openNow'),
    badge: props.openNowCount,
    icon: Clock,
    active: props.state.openNow,
  },
  {
    key: 'freeParking' as const,
    label: t('filters.freeParking'),
    icon: Car,
    active: props.state.freeParking,
  },
  {
    key: 'homeDelivery' as const,
    label: t('filters.homeDelivery'),
    icon: Truck,
    active: props.state.homeDelivery,
  },
  {
    key: 'collection' as const,
    label: t('filters.collection'),
    icon: Package,
    active: props.state.collection,
  },
  {
    key: 'selfScan' as const,
    label: t('filters.selfScan'),
    icon: ScanLine,
    active: props.state.selfScan,
  },
  {
    key: 'wifi' as const,
    label: t('filters.wifi'),
    icon: Wifi,
    active: props.state.wifi,
  },
  {
    key: 'flowers' as const,
    label: t('filters.flowers'),
    icon: Flower2,
    active: props.state.flowers,
  },
  {
    key: 'liquorService' as const,
    label: t('filters.liquorService'),
    icon: Wine,
    active: props.state.liquorService,
  },
])

function handleTypeChange(event: Event) {
  const select = event.target as HTMLSelectElement
  emit('changeLocationType', select.value as LocationType | '')
}
</script>

<template>
  <div
    role="group"
    :aria-label="t('a11y.filterControls')"
    class="flex flex-wrap items-center gap-2"
  >
    <div v-if="state.city" class="inline-flex">
      <button
        type="button"
        class="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#1A1A1A] px-3.5 py-1.5 text-xs font-bold text-[#FDC513] transition-colors hover:bg-[#2C2C2C]"
        @click="emit('clearCity')"
      >
        <span>{{ t('filters.cityChip', { city: state.city }) }}</span>
        <X class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>

    <div class="relative inline-flex items-center">
      <label :for="locationTypeSelectId" class="visually-hidden">
        {{ t('filters.allTypes') }}
      </label>
      <select
        :id="locationTypeSelectId"
        :value="state.locationType"
        class="min-h-9 cursor-pointer appearance-none rounded-full border border-[#D4D4D4] bg-white py-1.5 pl-3.5 pr-9 text-xs font-semibold text-[#1A1A1A] transition-colors hover:border-[#1A1A1A]"
        @change="handleTypeChange"
      >
        <option value="">{{ t('filters.allTypes') }}</option>
        <option
          v-for="item in locationTypes ?? []"
          :key="item.locationType"
          :value="item.locationType"
        >
          {{ t(`locationTypes.${item.locationType}`) }} ({{ item.count }})
        </option>
      </select>
      <ChevronDown
        class="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#525252]"
        aria-hidden="true"
      />
    </div>

    <button
      v-for="chip in quickFilters"
      :key="chip.key"
      type="button"
      :aria-pressed="chip.active"
      class="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
      :class="
        chip.active
          ? 'border-[#1A1A1A] bg-[#FDC513] text-[#1A1A1A] shadow-2xs'
          : 'border-[#D4D4D4] bg-white text-[#1A1A1A] hover:border-[#1A1A1A] hover:bg-[#FEF8E1]'
      "
      @click="emit('toggle', chip.key)"
    >
      <component :is="chip.icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{{ chip.label }}</span>
      <span
        v-if="chip.badge != null"
        class="ml-0.5 rounded-full px-1.5 py-0.2 text-[11px] font-bold"
        :class="chip.active ? 'bg-[#1A1A1A] text-[#FDC513]' : 'bg-[#F5F5F5] text-[#525252]'"
      >
        {{ chip.badge }}
      </span>
    </button>

    <button
      v-if="activeFilterCount > 0"
      type="button"
      class="ml-auto inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-transparent px-3 py-1.5 text-xs font-bold text-[#1A1A1A] underline underline-offset-2 transition-colors hover:bg-black/5"
      @click="emit('reset')"
    >
      <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
      <span>{{ t('filters.reset') }}</span>
    </button>
  </div>
</template>
