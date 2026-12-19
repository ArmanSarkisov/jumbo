<script setup lang="ts">
import { LocateFixed } from 'lucide-vue-next'

defineProps<{
  pinsCount: number
  omittedCount: number
}>()

const emit = defineEmits<{
  resetView: []
}>()

const { t } = useI18n()
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-jumbo-border bg-[#FAFAFA] px-4 py-2.5 text-xs"
  >
    <div class="flex flex-wrap items-center gap-2">
      <span class="font-bold text-jumbo-ink">
        {{ t('map.pinsShown', pinsCount) }}
      </span>
      <span v-if="omittedCount > 0" class="text-jumbo-muted">
        · {{ t('map.excludedNote', omittedCount) }}
      </span>
    </div>

    <Button variant="outline" size="xs" @click="emit('resetView')">
      <LocateFixed class="h-3.5 w-3.5" aria-hidden="true" />
      <span>{{ t('map.resetBounds') }}</span>
    </Button>
  </div>
</template>
