<script setup lang="ts">
import { CheckCircle2, Clock, Info } from 'lucide-vue-next'
import type { BadgeVariant } from '~/components/ui/Badge.vue'
import { formatOpeningStatusSummary, type OpeningStatusLike } from '~/utils/openingStatus'

const props = defineProps<{
  status: OpeningStatusLike
}>()

const { t } = useI18n()

const summary = computed(() =>
  formatOpeningStatusSummary(props.status, (key, params) => t(key, params ?? {})),
)

const badgeVariant = computed<BadgeVariant>(() => {
  if (summary.value.tone === 'open') return 'open'
  if (summary.value.tone === 'closed') return 'closed'
  return 'muted'
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
    <Badge :variant="badgeVariant">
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
    </Badge>

    <span
      v-if="summary.detailLabel"
      class="text-xs font-semibold"
      :class="summary.tone === 'open' ? 'text-jumbo-open' : 'text-jumbo-muted'"
    >
      {{ summary.detailLabel }}
    </span>
  </div>
</template>
