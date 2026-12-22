<script setup lang="ts">
import { Columns2, LayoutGrid, Map as MapIcon } from 'lucide-vue-next'
import { VALID_PAGE_SIZES, type ViewMode } from '~/utils/preferences'

defineProps<{
  totalCount: number
  rangeFrom: number
  rangeTo: number
  pending: boolean
  hasError?: boolean
  openNowCount?: number
  activeFilterCount: number
  pageSize: number
  view: ViewMode
}>()

const emit = defineEmits<{
  changePageSize: [pageSize: number]
  changeView: [view: ViewMode]
}>()

const { t } = useI18n()
const pageSizeSelectId = useId()

function handlePageSizeChange(rawValue: string) {
  emit('changePageSize', Number.parseInt(rawValue, 10))
}
</script>

<template>
  <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-baseline gap-2">
      <p v-if="!hasError" class="text-sm font-bold text-jumbo-ink">
        <template v-if="totalCount === 1 && rangeFrom > 0">
          {{ t('view.showingSingle') }}
        </template>
        <template v-else-if="totalCount > 0 && rangeFrom > 0">
          {{ t('view.showingRange', { from: rangeFrom, to: rangeTo, total: totalCount }) }}
        </template>
        <template v-else-if="!pending">
          {{ t('states.emptyTitle') }}
        </template>
      </p>
      <Badge
        v-if="!hasError && openNowCount != null && activeFilterCount === 0"
        variant="open"
        class="py-0.5"
      >
        {{ t('view.openNowSummary', { count: openNowCount }) }}
      </Badge>
    </div>

    <div class="flex min-h-[42px] w-full items-center justify-between gap-3 md:w-auto md:justify-end">
      <div v-if="view !== 'map'" class="flex items-center gap-2">
        <label :for="pageSizeSelectId" class="text-xs font-semibold text-jumbo-muted">
          {{ t('view.perPage') }}
        </label>
        <Select
          :id="pageSizeSelectId"
          :model-value="pageSize"
          bold
          @update:model-value="handlePageSizeChange"
        >
          <option v-for="size in VALID_PAGE_SIZES" :key="size" :value="size">
            {{ size }}
          </option>
        </Select>
      </div>

      <div
        role="group"
        :aria-label="t('a11y.viewModeSwitcher')"
        class="ml-auto inline-flex items-center rounded-xl border border-[#D4D4D4] bg-white p-1 md:ml-0"
      >
        <Button
          variant="ghost"
          size="xs"
          :active="view === 'list'"
          :aria-pressed="view === 'list'"
          @click="emit('changeView', 'list')"
        >
          <LayoutGrid class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{{ t('view.list') }}</span>
        </Button>

        <span class="hidden lg:inline-flex">
          <Button
            variant="ghost"
            size="xs"
            :active="view === 'split'"
            :aria-pressed="view === 'split'"
            @click="emit('changeView', 'split')"
          >
            <Columns2 class="h-3.5 w-3.5" aria-hidden="true" />
            <span>{{ t('view.split') }}</span>
          </Button>
        </span>

        <Button
          variant="ghost"
          size="xs"
          :active="view === 'map'"
          :aria-pressed="view === 'map'"
          @click="emit('changeView', 'map')"
        >
          <MapIcon class="h-3.5 w-3.5" aria-hidden="true" />
          <span>{{ t('view.map') }}</span>
        </Button>
      </div>
    </div>
  </div>
</template>
