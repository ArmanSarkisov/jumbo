<script setup lang="ts">
export type ButtonVariant =
  | 'primary'
  | 'dark'
  | 'outline'
  | 'ghost'
  | 'chip'
  | 'chip-dark'

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    active?: boolean
    pill?: boolean
    href?: string
    to?: string
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
    block?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'md',
    active: false,
    pill: false,
    href: undefined,
    to: undefined,
    type: 'button',
    disabled: false,
    block: false,
  },
)

const NuxtLinkComponent = resolveComponent('NuxtLink')

const resolvedTag = computed(() => {
  if (props.to) return NuxtLinkComponent
  if (props.href) return 'a'
  return 'button'
})

const shapeClass = computed(() => {
  if (props.pill || props.variant === 'chip' || props.variant === 'chip-dark') {
    return 'rounded-full'
  }
  if (props.size === 'xs') return 'rounded-lg'
  return 'rounded-xl'
})

const sizeClass = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'min-h-8 px-2.5 py-1 text-xs'
    case 'sm':
      return 'min-h-9 px-3.5 py-1.5 text-xs'
    case 'lg':
      return 'min-h-12 px-5 py-2.5 text-sm sm:px-6 sm:text-base'
    case 'icon':
      return 'min-h-10 min-w-10 p-0'
    case 'md':
    default:
      return 'min-h-10 px-3.5 py-2 text-xs'
  }
})

const variantClass = computed(() => {
  switch (props.variant) {
    case 'primary':
      return 'border border-transparent bg-[#FDC513] text-[#1A1A1A] hover:bg-[#EAB308]'
    case 'dark':
      return 'border border-transparent bg-[#1A1A1A] text-[#FDC513] hover:bg-[#2C2C2C]'
    case 'outline':
      return props.active
        ? 'border border-[#1A1A1A] bg-[#1A1A1A] text-[#FDC513]'
        : 'border border-[#D4D4D4] bg-white text-[#1A1A1A] hover:border-[#1A1A1A] hover:bg-[#FEF8E1]'
    case 'ghost':
      return props.active
        ? 'border border-transparent bg-[#1A1A1A] text-[#FDC513]'
        : 'border border-transparent bg-transparent text-[#1A1A1A] hover:bg-black/5'
    case 'chip':
      return props.active
        ? 'border border-[#1A1A1A] bg-[#FDC513] text-[#1A1A1A] shadow-2xs'
        : 'border border-[#D4D4D4] bg-white text-[#1A1A1A] hover:border-[#1A1A1A] hover:bg-[#FEF8E1]'
    case 'chip-dark':
      return 'border border-transparent bg-[#1A1A1A] text-[#FDC513] hover:bg-[#2C2C2C]'
    default:
      return ''
  }
})
</script>

<template>
  <component
    :is="resolvedTag"
    :to="to"
    :href="href"
    :type="!to && !href ? type : undefined"
    :disabled="!to && !href ? disabled : undefined"
    class="inline-flex cursor-pointer items-center justify-center gap-1.5 font-bold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-45"
    :class="[shapeClass, sizeClass, variantClass, block ? 'w-full' : '']"
  >
    <slot />
  </component>
</template>
