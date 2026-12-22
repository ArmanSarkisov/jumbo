<script setup lang="ts">
import { Info } from 'lucide-vue-next'
import { ORDERED_DAYS } from '~/constants/storeDetails'
import type { DayOfWeek } from '~/graphql/generated/graphql'
import type { StoreCardItem } from '~/utils/liveStoreStatus'

const props = defineProps<{
  storeName: string
  openingHours: StoreCardItem['openingHours']
  hasOpeningHours: boolean
  todayDay: DayOfWeek
}>()

const { t } = useI18n()

const hasUsableSchedule = computed(
  () => props.hasOpeningHours && ORDERED_DAYS.some((day) => Boolean(props.openingHours[day.key])),
)
</script>

<template>
  <section>
    <h3 class="mb-2.5 text-sm font-extrabold text-jumbo-ink">
      {{ t('detail.openingHours') }}
    </h3>
    <div
      v-if="!hasUsableSchedule"
      class="flex items-center gap-2 rounded-xl border border-jumbo-border bg-jumbo-surface px-4 py-3.5 text-sm font-medium text-jumbo-muted"
    >
      <Info class="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{{ t('status.hoursUnavailable') }}</span>
    </div>
    <div v-else class="overflow-hidden rounded-xl border border-jumbo-border">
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
