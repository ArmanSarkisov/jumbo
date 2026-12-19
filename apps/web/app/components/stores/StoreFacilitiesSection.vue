<script setup lang="ts">
import { Car, Package } from 'lucide-vue-next'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

const props = defineProps<{
  facilities: StoreCardItem['facilities']
}>()

const { t } = useI18n()

const enabledFlags = computed(() => {
  const f = props.facilities
  const candidates: Array<{ key: string; enabled: boolean }> = [
    { key: 'selfScan', enabled: f.selfScan },
    { key: 'selfCheckout', enabled: f.selfCheckout },
    { key: 'wifi', enabled: f.wifi },
    { key: 'flowers', enabled: f.flowers },
    { key: 'liquorService', enabled: f.liquorService },
    { key: 'pharmacy', enabled: f.pharmacy },
    { key: 'postOffice', enabled: f.postOffice },
    { key: 'photoService', enabled: f.photoService },
    { key: 'dryCleaning', enabled: f.dryCleaning },
    { key: 'kitchen', enabled: f.kitchen },
    { key: 'cookingStudio', enabled: f.cookingStudio },
  ]
  return candidates.filter((item) => item.enabled)
})
</script>

<template>
  <section>
    <h2 class="mb-2.5 text-sm font-extrabold text-[#1A1A1A]">
      {{ t('detail.facilitiesTitle') }}
    </h2>
    <div class="mb-3 flex flex-wrap gap-2">
      <Badge variant="brand" class="px-3">
        <Car class="h-3.5 w-3.5" aria-hidden="true" />
        {{ t(`parkingTypes.${facilities.parking}`) }}
      </Badge>
      <Badge variant="neutral" class="px-3 font-semibold">
        <Package class="h-3.5 w-3.5" aria-hidden="true" />
        {{ t(`pickUpTypes.${facilities.pickUpType}`) }}
      </Badge>
    </div>

    <ul
      v-if="enabledFlags.length > 0"
      role="list"
      class="flex flex-wrap gap-2"
    >
      <Badge
        v-for="flag in enabledFlags"
        :key="flag.key"
        as="li"
        variant="outline"
        class="px-3"
      >
        {{ t(`facilities.${flag.key}`) }}
      </Badge>
    </ul>
    <p v-else class="text-xs text-[#525252]">
      {{ t('detail.noExtraFacilities') }}
    </p>
  </section>
</template>
