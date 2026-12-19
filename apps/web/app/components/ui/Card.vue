<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    as?: 'div' | 'article' | 'section'
    variant?: 'default' | 'muted' | 'error'
    selected?: boolean
    interactive?: boolean
    padding?: 'none' | 'sm' | 'md' | 'lg'
  }>(),
  {
    as: 'div',
    variant: 'default',
    selected: false,
    interactive: false,
    padding: 'md',
  },
)

const variantClass = computed(() => {
  if (props.variant === 'error') {
    return 'border-[#FECACA] bg-[#FEF2F2]'
  }
  if (props.variant === 'muted') {
    return 'border-[#E5E5E5] bg-[#FAFAFA]'
  }
  if (props.selected) {
    return 'border-[#1A1A1A] bg-white ring-2 ring-[#FDC513]'
  }
  return props.interactive
    ? 'border-[#E5E5E5] bg-white hover:border-[#1A1A1A]/30 hover:shadow-md'
    : 'border-[#E5E5E5] bg-white'
})

const paddingClass = computed(() => {
  switch (props.padding) {
    case 'none':
      return ''
    case 'sm':
      return 'p-4'
    case 'lg':
      return 'p-8'
    case 'md':
    default:
      return 'p-5'
  }
})
</script>

<template>
  <component
    :is="as"
    class="rounded-2xl border shadow-2xs transition-all"
    :class="[variantClass, paddingClass]"
  >
    <slot />
  </component>
</template>
