<script setup lang="ts">
import { ORDERED_DAYS } from '~/constants/storeDetails'
import type { DayOfWeek } from '~/graphql/generated/graphql'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

defineProps<{
  storeName: string
  openingHours: StoreCardItem['openingHours']
  todayDay: DayOfWeek
}>()

const { t } = useI18n()
</script>

<template>
  <section>
    <h2 class="mb-2.5 text-sm font-extrabold text-[#1A1A1A]">
      {{ t('detail.openingHours') }}
    </h2>
    <div class="overflow-hidden rounded-xl border border-[#E5E5E5]">
      <table class="w-full border-collapse text-left text-sm">
        <caption class="visually-hidden">
          {{ t('detail.openingHours') }} — {{ storeName }}
        </caption>
        <thead class="bg-[#F5F5F5] text-xs font-bold uppercase tracking-wider text-[#525252]">
          <tr>
            <th scope="col" class="px-4 py-2.5">{{ t('detail.dayColumn') }}</th>
            <th scope="col" class="px-4 py-2.5 text-right">{{ t('detail.hoursColumn') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#EFEFEF]">
          <tr
            v-for="day in ORDERED_DAYS"
            :key="day.key"
            :class="
              todayDay === day.enumValue
                ? 'bg-[#FEF8E1] font-bold text-[#1A1A1A]'
                : 'bg-white text-[#1A1A1A]'
            "
          >
            <th scope="row" class="px-4 py-2.5 font-semibold">
              <span>{{ t(`days.${day.enumValue}`) }}</span>
              <Badge
                v-if="todayDay === day.enumValue"
                variant="dark"
                size="xs"
                class="ml-2 text-[10px] uppercase"
              >
                {{ t('detail.todayBadge') }}
              </Badge>
            </th>
            <td class="px-4 py-2.5 text-right tabular-nums">
              <template v-if="openingHours[day.key]">
                {{ openingHours[day.key]!.opensAt }} –
                {{ openingHours[day.key]!.closesAt }}
              </template>
              <span v-else class="text-[#525252]">
                {{ t('status.closedDay') }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
