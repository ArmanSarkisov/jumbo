<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    id?: string
    modelValue: string | number
    shape?: 'pill' | 'rounded'
    bold?: boolean
  }>(),
  {
    id: undefined,
    shape: 'rounded',
    bold: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

function handleChange(event: Event) {
  const select = event.target as HTMLSelectElement
  emit('update:modelValue', select.value)
}

const selectClasses = computed(() => [
  props.shape === 'pill' ? 'rounded-full pl-3.5 pr-9 py-1.5' : 'rounded-xl pl-3 pr-8 py-1',
  props.bold ? 'font-bold' : 'font-semibold',
])

const iconRightClass = computed(() =>
  props.shape === 'pill' ? 'right-3' : 'right-2.5',
)
</script>

<template>
  <div class="relative inline-flex items-center">
    <select
      :id="id"
      :value="modelValue"
      class="min-h-9 w-full cursor-pointer appearance-none truncate border border-[#D4D4D4] bg-white text-xs text-jumbo-ink transition-colors hover:border-jumbo-ink"
      :class="selectClasses"
      @change="handleChange"
    >
      <slot />
    </select>
    <ChevronDown
      class="pointer-events-none absolute h-3.5 w-3.5 text-jumbo-muted"
      :class="iconRightClass"
      aria-hidden="true"
    />
  </div>
</template>
