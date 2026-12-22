<script setup lang="ts">
import { RotateCcw, X } from 'lucide-vue-next'
import type { BooleanFilterKey, StoreLocatorState } from '~/composables/useStoreFilters'
import { QUICK_FILTERS } from '~/constants/storeFilters'
import type { GetStoreFilterFacetsQuery, LocationType } from '~/graphql/generated/graphql'

type LocationTypeCount = GetStoreFilterFacetsQuery['storeFilterFacets']['locationTypes'][number]

defineProps<{
  state: StoreLocatorState
  activeFilterCount: number
  openNowCount?: number
  locationTypes?: readonly LocationTypeCount[]
}>()

const emit = defineEmits<{
  toggle: [key: BooleanFilterKey]
  changeLocationType: [value: LocationType | '']
  clearCity: []
  reset: []
}>()

const { t } = useI18n()
const locationTypeSelectId = useId()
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

    <div class="w-full sm:w-64">
      <label :for="locationTypeSelectId" class="visually-hidden">
        {{ t('filters.allTypes') }}
      </label>
      <Select
        :id="locationTypeSelectId"
        :model-value="state.locationType"
        shape="pill"
        class="w-full"
        @update:model-value="emit('changeLocationType', $event as LocationType | '')"
      >
        <option value="">{{ t('filters.allTypes') }}</option>
        <option
          v-for="item in locationTypes ?? []"
          :key="item.locationType"
          :value="item.locationType"
        >
          {{ t(`locationTypes.${item.locationType}`) }}{{ activeFilterCount === 0 ? ` (${item.count})` : '' }}
        </option>
      </Select>
    </div>

    <Button
      v-for="chip in QUICK_FILTERS"
      :key="chip.key"
      variant="chip"
      size="sm"
      :active="state[chip.key]"
      :aria-pressed="state[chip.key]"
      class="font-semibold"
      @click="emit('toggle', chip.key)"
    >
      <component :is="chip.icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{{ t(chip.labelKey) }}</span>
      <Badge
        v-if="chip.showsOpenNowCount && openNowCount != null && activeFilterCount === 0"
        :variant="state[chip.key] ? 'dark' : 'muted'"
        size="xs"
        class="ml-0.5 px-1.5"
      >
        {{ openNowCount }}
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
