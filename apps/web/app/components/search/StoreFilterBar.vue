<script setup lang="ts">
import {
  Car,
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
</script>

<template>
  <div
    role="group"
    :aria-label="t('a11y.filterControls')"
    class="flex flex-wrap items-center gap-2"
  >
    <div v-if="state.city" class="inline-flex">
      <Button
        variant="chip-dark"
        size="sm"
        @click="emit('clearCity')"
      >
        <span>{{ t('filters.cityChip', { city: state.city }) }}</span>
        <X class="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>

    <div class="inline-flex items-center">
      <label :for="locationTypeSelectId" class="visually-hidden">
        {{ t('filters.allTypes') }}
      </label>
      <Select
        :id="locationTypeSelectId"
        :model-value="state.locationType"
        shape="pill"
        @update:model-value="emit('changeLocationType', $event as LocationType | '')"
      >
        <option value="">{{ t('filters.allTypes') }}</option>
        <option
          v-for="item in locationTypes ?? []"
          :key="item.locationType"
          :value="item.locationType"
        >
          {{ t(`locationTypes.${item.locationType}`) }} ({{ item.count }})
        </option>
      </Select>
    </div>

    <Button
      v-for="chip in quickFilters"
      :key="chip.key"
      variant="chip"
      size="sm"
      :active="chip.active"
      :aria-pressed="chip.active"
      class="font-semibold"
      @click="emit('toggle', chip.key)"
    >
      <component :is="chip.icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{{ chip.label }}</span>
      <Badge
        v-if="chip.badge != null"
        :variant="chip.active ? 'dark' : 'muted'"
        size="xs"
        class="ml-0.5 px-1.5"
      >
        {{ chip.badge }}
      </Badge>
    </Button>

    <Button
      v-if="activeFilterCount > 0"
      variant="ghost"
      size="sm"
      pill
      class="ml-auto underline underline-offset-2"
      @click="emit('reset')"
    >
      <RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
      <span>{{ t('filters.reset') }}</span>
    </Button>
  </div>
</template>
