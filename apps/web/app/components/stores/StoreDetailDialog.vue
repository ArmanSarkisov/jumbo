<script setup lang="ts">
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Info,
  MapPin,
  RotateCcw,
  X,
} from 'lucide-vue-next'
import type { StoreCardItem } from '~/utils/liveStoreStatus'
import { toSafeExternalUrl } from '~/utils/safeUrl'

const props = defineProps<{
  store: StoreCardItem | null
  error?: boolean
}>()

const emit = defineEmits<{
  close: []
  retry: []
  focusOnMap: [store: StoreCardItem]
}>()

const { t } = useI18n()
const dialogRef = ref<HTMLDialogElement | null>(null)
const titleId = useId()

const isOpen = computed(() => props.store !== null || Boolean(props.error))
const safeWebsiteUrl = computed(() => toSafeExternalUrl(props.store?.websiteUrl))

const { close: closeDialog, handleNativeClose, handlePointerDown, handlePointerUp } =
  useNativeDialog(dialogRef, isOpen, () => emit('close'))

const { copied: copiedAddress, copy: copyText, reset: resetCopied } = useCopyToClipboard()

watch(
  () => props.store?.storeId,
  () => resetCopied(),
)

function handleCopyAddress() {
  if (!props.store) return
  void copyText(props.store.address.formattedAddress)
}

function handleShowOnMap() {
  if (!props.store) return
  const target = props.store
  closeDialog()
  emit('focusOnMap', target)
}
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
      class="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-2xl border border-jumbo-border bg-white shadow-2xl"
    >
      <!-- Dialog Header -->
      <div class="flex items-start justify-between gap-4 border-b border-jumbo-border bg-jumbo-yellow px-6 py-5">
        <div class="min-w-0">
          <div class="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="dark" shape="rounded">
              {{ t(`locationTypes.${store.facilities.locationType}`) }}
            </Badge>
            <span class="text-xs font-bold text-jumbo-ink/80">
              {{ t('detail.storeIdLabel', { id: store.storeId }) }} ·
              {{ t('detail.complexNumberLabel', { number: store.complexNumber }) }}
            </span>
          </div>
          <h2 :id="titleId" class="text-xl font-black leading-tight text-jumbo-ink sm:text-2xl">
            {{ store.name }}
          </h2>
        </div>

        <Button
          variant="ghost"
          size="icon"
          autofocus
          :aria-label="t('a11y.closeDialog')"
          class="shrink-0 bg-jumbo-ink/10 hover:bg-jumbo-ink hover:text-jumbo-yellow"
          @click="closeDialog"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>

      <!-- Dialog Body -->
      <div class="space-y-6 overflow-y-auto px-6 py-5">
        <div class="grid gap-4 sm:grid-cols-2">
          <Card variant="muted" padding="sm">
            <h3 class="mb-2 text-xs font-bold uppercase tracking-wider text-jumbo-muted">
              {{ t('detail.openingHours') }}
            </h3>
            <StoreStatusBadge :status="store.openingStatus" />
          </Card>

          <Card variant="muted" padding="sm">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-jumbo-muted">
                {{ t('detail.address') }}
              </h3>
              <Button
                variant="ghost"
                size="xs"
                class="min-h-7 px-2 py-0.5"
                @click="handleCopyAddress"
              >
                <Check v-if="copiedAddress" class="h-3.5 w-3.5 text-jumbo-open" aria-hidden="true" />
                <Copy v-else class="h-3.5 w-3.5" aria-hidden="true" />
                <span>{{ copiedAddress ? t('detail.copied') : t('detail.copyAddress') }}</span>
              </Button>
            </div>
            <span aria-live="polite" class="visually-hidden">
              {{ copiedAddress ? t('a11y.addressCopied') : '' }}
            </span>
            <address class="text-sm not-italic text-jumbo-ink">
              <span class="block font-semibold">{{ store.address.formattedStreet }}</span>
              <span class="block text-jumbo-muted">
                {{ store.address.formattedPostalCode }} {{ store.address.displayCity }}
              </span>
              <span v-if="store.address.state" class="block text-xs text-jumbo-muted">
                {{ store.address.state }}, {{ store.address.countryCode }}
              </span>
            </address>
          </Card>
        </div>

        <p
          v-if="!store.coordinates"
          class="flex items-center gap-2 rounded-xl bg-jumbo-surface px-4 py-3 text-xs font-medium text-jumbo-muted"
        >
          <Info class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{{ t('detail.noCoordinatesNote') }}</span>
        </p>
        <p
          v-else-if="store.coordinates.wasNormalized"
          class="flex items-center gap-2 rounded-xl bg-jumbo-yellow-soft px-4 py-3 text-xs font-medium text-jumbo-ink"
        >
          <Info class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{{ t('detail.normalizedCoordNote') }}</span>
        </p>

        <StoreHoursTable
          :store-name="store.name"
          :opening-hours="store.openingHours"
          :today-day="store.openingStatus.todayDay"
        />

        <StoreCommerceChannels :commerce="store.commerce" />

        <StoreFacilitiesSection :facilities="store.facilities" />
      </div>

      <!-- Dialog Footer Actions -->
      <div class="flex flex-wrap items-center justify-end gap-2.5 border-t border-jumbo-border bg-[#FAFAFA] px-6 py-4">
        <Button
          v-if="store.coordinates"
          variant="outline"
          class="px-4 text-sm"
          @click="handleShowOnMap"
        >
          <MapPin class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('card.showOnMap') }}</span>
        </Button>

        <Button
          v-if="safeWebsiteUrl"
          variant="dark"
          :href="safeWebsiteUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="px-4 text-sm"
        >
          <span>
            {{ t('card.visitWebsite') }}
            <span class="visually-hidden">{{ t('a11y.opensInNewTab') }}</span>
          </span>
          <ExternalLink class="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>

    <div
      v-else-if="error"
      class="flex flex-col overflow-hidden rounded-2xl border border-jumbo-border bg-white shadow-2xl"
    >
      <div class="flex items-center justify-between gap-4 border-b border-jumbo-border bg-jumbo-closed-bg px-6 py-4">
        <h2 :id="titleId" class="flex items-center gap-2 text-lg font-extrabold text-jumbo-closed">
          <AlertTriangle class="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{{ t('detail.loadErrorTitle') }}</span>
        </h2>
        <Button
          variant="ghost"
          size="icon"
          autofocus
          :aria-label="t('a11y.closeDialog')"
          @click="closeDialog"
        >
          <X class="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
      <div class="px-6 py-5 text-sm text-jumbo-muted">
        {{ t('detail.loadErrorDescription') }}
      </div>
      <div class="flex justify-end gap-2.5 border-t border-jumbo-border bg-[#FAFAFA] px-6 py-4">
        <Button variant="outline" @click="closeDialog">
          {{ t('a11y.closeDialog') }}
        </Button>
        <Button variant="dark" @click="emit('retry')">
          <RotateCcw class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('states.retry') }}</span>
        </Button>
      </div>
    </div>
  </dialog>
</template>
