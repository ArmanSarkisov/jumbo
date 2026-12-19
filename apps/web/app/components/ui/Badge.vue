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
      return 'bg-[#FEF8E1] text-[#1A1A1A] font-bold'
    case 'dark':
      return 'bg-[#1A1A1A] text-[#FDC513] font-bold'
    case 'open':
      return 'bg-[#E8F5EC] text-[#146C2E] font-bold'
    case 'closed':
      return 'bg-[#FEF2F2] text-[#991B1B] font-bold'
    case 'muted':
      return 'bg-[#F3F4F6] text-[#525252] font-semibold'
    case 'outline':
      return 'border border-[#E5E5E5] bg-white text-[#1A1A1A] font-semibold'
    case 'neutral':
    default:
      return 'bg-[#F5F5F5] text-[#1A1A1A] font-medium'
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
