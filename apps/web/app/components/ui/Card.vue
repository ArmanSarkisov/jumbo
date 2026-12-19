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
    return 'border-[#FECACA] bg-jumbo-closed-bg'
  }
  if (props.variant === 'muted') {
    return 'border-jumbo-border bg-[#FAFAFA]'
  }
  if (props.selected) {
    return 'border-jumbo-ink bg-white ring-2 ring-jumbo-yellow'
  }
  return props.interactive
    ? 'border-jumbo-border bg-white hover:border-jumbo-ink/30 hover:shadow-md'
    : 'border-jumbo-border bg-white'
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
