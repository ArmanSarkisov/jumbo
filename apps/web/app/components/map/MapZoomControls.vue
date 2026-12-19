<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'

defineProps<{
  canZoomIn: boolean
  canZoomOut: boolean
}>()

const emit = defineEmits<{
  zoomIn: []
  zoomOut: []
}>()

const { t } = useI18n()
</script>

<template>
  <div
    class="absolute left-3 top-3 z-10 flex flex-col overflow-hidden rounded-xl border border-[#1A1A1A]/20 bg-white shadow-md"
  >
    <button
      type="button"
      :aria-label="t('map.zoomIn')"
      :disabled="!canZoomIn"
      class="inline-flex h-10 w-10 cursor-pointer items-center justify-center border-b border-[#E5E5E5] bg-white text-[#1A1A1A] transition-colors hover:bg-[#FEF8E1] disabled:cursor-not-allowed disabled:opacity-40"
      @click="emit('zoomIn')"
    >
      <Plus class="h-4 w-4" aria-hidden="true" />
    </button>
    <button
      type="button"
      :aria-label="t('map.zoomOut')"
      :disabled="!canZoomOut"
      class="inline-flex h-10 w-10 cursor-pointer items-center justify-center bg-white text-[#1A1A1A] transition-colors hover:bg-[#FEF8E1] disabled:cursor-not-allowed disabled:opacity-40"
      @click="emit('zoomOut')"
    >
      <Minus class="h-4 w-4" aria-hidden="true" />
    </button>
  </div>
</template>
