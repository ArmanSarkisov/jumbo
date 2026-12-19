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
    <h3 class="mb-2.5 text-sm font-extrabold text-jumbo-ink">
      {{ t('detail.openingHours') }}
    </h3>
    <div class="overflow-hidden rounded-xl border border-jumbo-border">
      <table class="w-full border-collapse text-left text-sm">
        <caption class="visually-hidden">
          {{ t('detail.openingHours') }} — {{ storeName }}
        </caption>
        <thead class="bg-jumbo-surface text-xs font-bold uppercase tracking-wider text-jumbo-muted">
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
                ? 'bg-jumbo-yellow-soft font-bold text-jumbo-ink'
                : 'bg-white text-jumbo-ink'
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
              <span v-else class="text-jumbo-muted">
                {{ t('status.closedDay') }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
