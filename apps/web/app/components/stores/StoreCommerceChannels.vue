<script setup lang="ts">
import { Package, ShoppingBag, Truck } from 'lucide-vue-next'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

const props = defineProps<{
  commerce: StoreCardItem['commerce']
}>()

const { t } = useI18n()

const channels = computed(() => [
  {
    key: 'inStore',
    label: t('commerce.inStore'),
    available: props.commerce.inStore.available,
    icon: ShoppingBag,
  },
  {
    key: 'homeDelivery',
    label: t('commerce.homeDelivery'),
    available: props.commerce.homeDelivery.available,
    icon: Truck,
  },
  {
    key: 'collection',
    label: t('commerce.collection'),
    available: props.commerce.collection.available,
    icon: Package,
  },
])
</script>

<template>
  <section>
    <h2 class="mb-2.5 text-sm font-extrabold text-[#1A1A1A]">
      {{ t('commerce.title') }}
    </h2>
    <ul role="list" class="grid gap-2.5 sm:grid-cols-3">
      <li
        v-for="channel in channels"
        :key="channel.key"
        class="flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold"
        :class="
          channel.available
            ? 'border-[#BBF7D0] bg-[#E8F5EC] text-[#146C2E]'
            : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#525252]'
        "
      >
        <component :is="channel.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <span class="block font-bold">{{ channel.label }}</span>
          <span class="block text-[11px] opacity-85">
            {{ channel.available ? t('commerce.available') : t('commerce.unavailable') }}
          </span>
        </div>
      </li>
    </ul>
  </section>
</template>
