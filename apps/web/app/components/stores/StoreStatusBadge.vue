<script setup lang="ts">
import { CheckCircle2, Clock, Info } from 'lucide-vue-next'
import { formatOpeningStatusSummary, type OpeningStatusLike } from '~/utils/openingStatus'

const props = defineProps<{
  status: OpeningStatusLike
}>()

const { t } = useI18n()

const summary = computed(() =>
  formatOpeningStatusSummary(props.status, (key, params) => t(key, params ?? {})),
)
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
      :class="{
        'bg-[#E8F5EC] text-[#146C2E]': summary.tone === 'open',
        'bg-[#FEF2F2] text-[#991B1B]': summary.tone === 'closed',
        'bg-[#F3F4F6] text-[#525252]': summary.tone === 'unknown',
      }"
    >
      <CheckCircle2
        v-if="summary.tone === 'open'"
        class="h-3.5 w-3.5 shrink-0"
        aria-hidden="true"
      />
      <Clock
        v-else-if="summary.tone === 'closed'"
        class="h-3.5 w-3.5 shrink-0"
        aria-hidden="true"
      />
      <Info
        v-else
        class="h-3.5 w-3.5 shrink-0"
        aria-hidden="true"
      />
      <span>{{ summary.badgeLabel }}</span>
    </span>

    <span
      v-if="summary.detailLabel"
      class="text-xs font-semibold"
      :class="{
        'text-[#146C2E]': summary.tone === 'open',
        'text-[#525252]': summary.tone !== 'open',
      }"
    >
      {{ summary.detailLabel }}
    </span>
  </div>
</template>
