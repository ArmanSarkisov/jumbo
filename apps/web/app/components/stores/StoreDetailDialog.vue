<script setup lang="ts">
import {
  Car,
  Check,
  Copy,
  ExternalLink,
  Info,
  MapPin,
  Package,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-vue-next'
import type { StoreCardItem } from './StoreCard.vue'
import type { DayOfWeek } from '~/graphql/generated/graphql'

const props = defineProps<{
  store: StoreCardItem | null
}>()

const emit = defineEmits<{
  close: []
  focusOnMap: [store: StoreCardItem]
}>()

const { t } = useI18n()
const dialogRef = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const copiedAddress = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

type OpeningHoursDayKey = Exclude<keyof StoreCardItem['openingHours'], '__typename'>

const orderedDays: ReadonlyArray<{
  key: OpeningHoursDayKey
  enumValue: DayOfWeek
}> = [
  { key: 'monday', enumValue: 'MONDAY' },
  { key: 'tuesday', enumValue: 'TUESDAY' },
  { key: 'wednesday', enumValue: 'WEDNESDAY' },
  { key: 'thursday', enumValue: 'THURSDAY' },
  { key: 'friday', enumValue: 'FRIDAY' },
  { key: 'saturday', enumValue: 'SATURDAY' },
  { key: 'sunday', enumValue: 'SUNDAY' },
]

const facilityFlags = computed(() => {
  if (!props.store) return []
  const f = props.store.facilities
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

const commerceChannels = computed(() => {
  if (!props.store) return []
  return [
    {
      key: 'inStore',
      label: t('commerce.inStore'),
      available: props.store.commerce.inStore.available,
      icon: ShoppingBag,
    },
    {
      key: 'homeDelivery',
      label: t('commerce.homeDelivery'),
      available: props.store.commerce.homeDelivery.available,
      icon: Truck,
    },
    {
      key: 'collection',
      label: t('commerce.collection'),
      available: props.store.commerce.collection.available,
      icon: Package,
    },
  ]
})

watch(
  () => props.store,
  async (nextStore) => {
    copiedAddress.value = false
    await nextTick()
    const el = dialogRef.value
    if (!el) return

    if (nextStore && !el.open) {
      el.showModal()
    } else if (!nextStore && el.open) {
      el.close()
    }
  },
  { immediate: true },
)

// Safari fallback for `<dialog closedby="any">` light-dismiss (per Modern Web Guidance)
let pressedOutside = false

function isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect()
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
}

function handlePointerDown(event: PointerEvent) {
  const el = dialogRef.value
  if (!el || 'closedBy' in HTMLDialogElement.prototype) return
  pressedOutside = isOutsideDialog(event, el)
}

function handlePointerUp(event: PointerEvent) {
  const el = dialogRef.value
  if (!el || 'closedBy' in HTMLDialogElement.prototype) return
  if (pressedOutside && isOutsideDialog(event, el)) {
    el.close()
  }
  pressedOutside = false
}

function handleNativeClose() {
  if (dialogRef.value) {
    dialogRef.value.returnValue = ''
  }
  emit('close')
}

function closeDialog() {
  dialogRef.value?.close()
}

async function copyAddress() {
  if (!props.store || typeof navigator === 'undefined' || !navigator.clipboard) return
  try {
    await navigator.clipboard.writeText(props.store.address.formattedAddress)
    copiedAddress.value = true
    if (copiedTimer) clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      copiedAddress.value = false
    }, 2000)
  } catch {
    // Ignore clipboard rejection in restricted contexts
  }
}

function handleShowOnMap() {
  if (!props.store) return
  const target = props.store
  closeDialog()
  emit('focusOnMap', target)
}

onBeforeUnmount(() => {
  if (copiedTimer) clearTimeout(copiedTimer)
})
</script>

<template>
  <dialog
    ref="dialogRef"
    class="jumbo-dialog"
    closedby="any"
    :aria-labelledby="titleId"
    @close="handleNativeClose"
    @pointerdown="handlePointerDown"
    @pointerup="handlePointerUp"
  >
    <div
      v-if="store"
      class="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-2xl"
    >
      <!-- Dialog Header -->
      <div class="flex items-start justify-between gap-4 border-b border-[#E5E5E5] bg-[#FDC513] px-6 py-5">
        <div class="min-w-0">
          <div class="mb-1.5 flex flex-wrap items-center gap-2">
            <span class="rounded-md bg-[#1A1A1A] px-2.5 py-0.5 text-xs font-bold text-[#FDC513]">
              {{ t(`locationTypes.${store.facilities.locationType}`) }}
            </span>
            <span class="text-xs font-bold text-[#1A1A1A]/80">
              {{ t('detail.storeIdLabel', { id: store.storeId }) }} ·
              {{ t('detail.complexNumberLabel', { number: store.complexNumber }) }}
            </span>
          </div>
          <h1 :id="titleId" class="text-xl font-black leading-tight text-[#1A1A1A] sm:text-2xl">
            {{ store.name }}
          </h1>
        </div>

        <button
          type="button"
          autofocus
          :aria-label="t('a11y.closeDialog')"
          class="inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#1A1A1A]/10 text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#FDC513]"
          @click="closeDialog"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <!-- Dialog Body -->
      <div class="space-y-6 overflow-y-auto px-6 py-5">
        <!-- Status + Address -->
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
            <h2 class="mb-2 text-xs font-bold uppercase tracking-wider text-[#525252]">
              {{ t('detail.openingHours') }}
            </h2>
            <StoreStatusBadge :status="store.openingStatus" />
          </div>

          <div class="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h2 class="text-xs font-bold uppercase tracking-wider text-[#525252]">
                {{ t('detail.address') }}
              </h2>
              <button
                type="button"
                class="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold text-[#1A1A1A] transition-colors hover:bg-black/5"
                @click="copyAddress"
              >
                <Check v-if="copiedAddress" class="h-3.5 w-3.5 text-[#146C2E]" aria-hidden="true" />
                <Copy v-else class="h-3.5 w-3.5" aria-hidden="true" />
                <span>{{ copiedAddress ? t('detail.copied') : t('detail.copyAddress') }}</span>
              </button>
            </div>
            <address class="text-sm not-italic text-[#1A1A1A]">
              <span class="block font-semibold">{{ store.address.formattedStreet }}</span>
              <span class="block text-[#525252]">
                {{ store.address.formattedPostalCode }} {{ store.address.displayCity }}
              </span>
              <span v-if="store.address.state" class="block text-xs text-[#525252]">
                {{ store.address.state }}, {{ store.address.countryCode }}
              </span>
            </address>
          </div>
        </div>

        <!-- Coordinate Data Quality Note (when applicable) -->
        <p
          v-if="!store.coordinates"
          class="flex items-center gap-2 rounded-xl bg-[#F5F5F5] px-4 py-3 text-xs font-medium text-[#525252]"
        >
          <Info class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{{ t('detail.noCoordinatesNote') }}</span>
        </p>
        <p
          v-else-if="store.coordinates.wasNormalized"
          class="flex items-center gap-2 rounded-xl bg-[#FEF8E1] px-4 py-3 text-xs font-medium text-[#1A1A1A]"
        >
          <Info class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{{ t('detail.normalizedCoordNote') }}</span>
        </p>

        <!-- Weekly Opening Hours Table -->
        <section>
          <h2 class="mb-2.5 text-sm font-extrabold text-[#1A1A1A]">
            {{ t('detail.openingHours') }}
          </h2>
          <div class="overflow-hidden rounded-xl border border-[#E5E5E5]">
            <table class="w-full border-collapse text-left text-sm">
              <caption class="visually-hidden">
                {{ t('detail.openingHours') }} — {{ store.name }}
              </caption>
              <thead class="bg-[#F5F5F5] text-xs font-bold uppercase tracking-wider text-[#525252]">
                <tr>
                  <th scope="col" class="px-4 py-2.5">{{ t('detail.dayColumn') }}</th>
                  <th scope="col" class="px-4 py-2.5 text-right">{{ t('detail.hoursColumn') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#EFEFEF]">
                <tr
                  v-for="day in orderedDays"
                  :key="day.key"
                  :class="
                    store.openingStatus.todayDay === day.enumValue
                      ? 'bg-[#FEF8E1] font-bold text-[#1A1A1A]'
                      : 'bg-white text-[#1A1A1A]'
                  "
                >
                  <th scope="row" class="px-4 py-2.5 font-semibold">
                    <span>{{ t(`days.${day.enumValue}`) }}</span>
                    <span
                      v-if="store.openingStatus.todayDay === day.enumValue"
                      class="ml-2 rounded-full bg-[#1A1A1A] px-2 py-0.5 text-[10px] font-bold uppercase text-[#FDC513]"
                    >
                      {{ t('detail.todayBadge') }}
                    </span>
                  </th>
                  <td class="px-4 py-2.5 text-right tabular-nums">
                    <template v-if="store.openingHours[day.key]">
                      {{ store.openingHours[day.key]!.opensAt }} –
                      {{ store.openingHours[day.key]!.closesAt }}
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

        <!-- Commerce Channels -->
        <section>
          <h2 class="mb-2.5 text-sm font-extrabold text-[#1A1A1A]">
            {{ t('commerce.title') }}
          </h2>
          <ul role="list" class="grid gap-2.5 sm:grid-cols-3">
            <li
              v-for="channel in commerceChannels"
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

        <!-- Facilities -->
        <section>
          <h2 class="mb-2.5 text-sm font-extrabold text-[#1A1A1A]">
            {{ t('detail.facilitiesTitle') }}
          </h2>
          <div class="mb-3 flex flex-wrap gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-[#FEF8E1] px-3 py-1 text-xs font-bold text-[#1A1A1A]">
              <Car class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t(`parkingTypes.${store.facilities.parking}`) }}
            </span>
            <span class="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 py-1 text-xs font-semibold text-[#1A1A1A]">
              <Package class="h-3.5 w-3.5" aria-hidden="true" />
              {{ t(`pickUpTypes.${store.facilities.pickUpType}`) }}
            </span>
          </div>
          <ul
            v-if="facilityFlags.length > 0"
            role="list"
            class="flex flex-wrap gap-2"
          >
            <li
              v-for="flag in facilityFlags"
              :key="flag.key"
              class="rounded-full border border-[#E5E5E5] bg-white px-3 py-1 text-xs font-semibold text-[#1A1A1A]"
            >
              {{ t(`facilities.${flag.key}`) }}
            </li>
          </ul>
          <p v-else class="text-xs text-[#525252]">
            {{ t('detail.noExtraFacilities') }}
          </p>
        </section>
      </div>

      <!-- Dialog Footer Actions -->
      <div class="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E5E5E5] bg-[#FAFAFA] px-6 py-4">
        <button
          v-if="store.coordinates"
          type="button"
          class="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4D4D4] bg-white px-4 py-2 text-sm font-bold text-[#1A1A1A] transition-colors hover:border-[#1A1A1A]"
          @click="handleShowOnMap"
        >
          <MapPin class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('card.showOnMap') }}</span>
        </button>

        <a
          v-if="store.websiteUrl"
          :href="store.websiteUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#1A1A1A] px-4 py-2 text-sm font-bold text-[#FDC513] no-underline transition-colors hover:bg-[#2C2C2C]"
        >
          <span>
            {{ t('card.visitWebsite') }}
            <span class="visually-hidden">{{ t('a11y.opensInNewTab') }}</span>
          </span>
          <ExternalLink class="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  </dialog>
</template>
