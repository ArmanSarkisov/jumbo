<script setup lang="ts">
export type BadgeVariant =
  | 'brand'
  | 'dark'
  | 'neutral'
  | 'open'
  | 'closed'
  | 'muted'
  | 'outline'

export type BadgeSize = 'xs' | 'sm'
export type BadgeShape = 'pill' | 'rounded'

const props = withDefaults(
  defineProps<{
    variant?: BadgeVariant
    size?: BadgeSize
    shape?: BadgeShape
    as?: 'span' | 'div' | 'li'
  }>(),
  {
    variant: 'neutral',
    size: 'sm',
    shape: 'pill',
    as: 'span',
  },
)

const variantClass = computed(() => {
  switch (props.variant) {
    case 'brand':
      return 'bg-jumbo-yellow-soft text-jumbo-ink font-bold'
    case 'dark':
      return 'bg-jumbo-ink text-jumbo-yellow font-bold'
    case 'open':
      return 'bg-jumbo-open-bg text-jumbo-open font-bold'
    case 'closed':
      return 'bg-jumbo-closed-bg text-jumbo-closed font-bold'
    case 'muted':
      return 'bg-[#F3F4F6] text-jumbo-muted font-semibold'
    case 'outline':
      return 'border border-jumbo-border bg-white text-jumbo-ink font-semibold'
    case 'neutral':
    default:
      return 'bg-jumbo-surface text-jumbo-ink font-medium'
  }
})

const sizeClass = computed(() =>
  props.size === 'xs'
    ? 'px-2 py-0.5 text-[11px] leading-tight'
    : 'px-2.5 py-1 text-xs',
)

const shapeClass = computed(() =>
  props.shape === 'rounded' ? 'rounded-md' : 'rounded-full',
)
</script>

<template>
  <component
    :is="as"
    class="inline-flex items-center gap-1.5"
    :class="[variantClass, sizeClass, shapeClass]"
  >
    <slot />
  </component>
</template>
