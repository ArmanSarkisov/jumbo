<script setup lang="ts">
import { Car, Package } from 'lucide-vue-next'
import { FACILITY_KEYS } from '~/constants/storeDetails'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

const props = defineProps<{
  facilities: StoreCardItem['facilities']
}>()

const { t } = useI18n()

const enabledFlags = computed(() =>
  FACILITY_KEYS.filter((key) => props.facilities[key]),
)
</script>

<template>
  <section>
    <h3 class="mb-2.5 text-sm font-extrabold text-jumbo-ink">
      {{ t('detail.facilitiesTitle') }}
    </h3>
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
        v-for="flagKey in enabledFlags"
        :key="flagKey"
        as="li"
        variant="outline"
        class="px-3"
      >
        {{ t(`facilities.${flagKey}`) }}
      </Badge>
    </ul>
    <p v-else class="text-xs text-jumbo-muted">
      {{ t('detail.noExtraFacilities') }}
    </p>
  </section>
</template>
