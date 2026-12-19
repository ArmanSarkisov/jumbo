<script setup lang="ts">
import { WifiOff } from 'lucide-vue-next'

defineProps<{
  visible: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <div
    v-if="visible"
    role="status"
    class="mb-4 flex items-center gap-2.5 rounded-xl border border-[#F59E0B]/40 bg-[#FEF8E1] px-4 py-3 text-xs font-semibold text-[#1A1A1A]"
  >
    <WifiOff class="h-4 w-4 shrink-0" aria-hidden="true" />
    <span>{{ t('states.offlineNotice') }}</span>
  </div>
</template>
