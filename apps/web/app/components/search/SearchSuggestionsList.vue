<script setup lang="ts">
import { Building2, MapPin } from 'lucide-vue-next'
import {
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxViewport,
} from 'reka-ui'
import type { StoreSuggestion } from '~/composables/useStoreAutocomplete'

defineProps<{
  isLoading: boolean
  citySuggestions: readonly StoreSuggestion[]
  storeSuggestions: readonly StoreSuggestion[]
}>()

const { t } = useI18n()
</script>

<template>
  <ComboboxContent
    position="inline"
    :aria-label="t('search.suggestionsLabel')"
    class="absolute inset-x-0 top-full z-40 mt-1.5 w-full overflow-hidden rounded-xl border border-jumbo-border bg-white shadow-xl"
  >
    <ComboboxViewport class="max-h-[min(20rem,45dvh)] overflow-y-auto overscroll-contain p-1.5">
      <div
        v-if="isLoading"
        role="status"
        aria-live="polite"
        class="px-3 py-3 text-sm text-jumbo-muted"
      >
        {{ t('a11y.loadingStores') }}…
      </div>

      <template v-else>
        <ComboboxEmpty class="px-3 py-3 text-sm text-jumbo-muted">
          {{ t('search.noSuggestions') }}
        </ComboboxEmpty>

        <ComboboxGroup v-if="citySuggestions.length > 0" class="mb-1">
          <ComboboxLabel
            class="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-jumbo-muted"
          >
            {{ t('search.citiesGroup') }}
          </ComboboxLabel>
          <ComboboxItem
            v-for="item in citySuggestions"
            :key="item.id"
            :value="item"
            class="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm text-jumbo-ink outline-none data-[highlighted]:bg-jumbo-yellow-soft data-[highlighted]:text-jumbo-ink"
          >
            <span class="flex items-center gap-2.5 font-semibold">
              <MapPin class="h-4 w-4 shrink-0 text-jumbo-ink" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </span>
            <Badge v-if="item.matchCount != null" variant="muted">
              {{ t('search.storeCount', item.matchCount) }}
            </Badge>
          </ComboboxItem>
        </ComboboxGroup>

        <ComboboxGroup v-if="storeSuggestions.length > 0">
          <ComboboxLabel
            class="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-jumbo-muted"
          >
            {{ t('search.storesGroup') }}
          </ComboboxLabel>
          <ComboboxItem
            v-for="item in storeSuggestions"
            :key="item.id"
            :value="item"
            class="flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm text-jumbo-ink outline-none data-[highlighted]:bg-jumbo-yellow-soft"
          >
            <Building2 class="mt-0.5 h-4 w-4 shrink-0 text-jumbo-muted" aria-hidden="true" />
            <span class="flex min-w-0 flex-col">
              <span class="truncate font-semibold text-jumbo-ink">{{ item.label }}</span>
              <span v-if="item.secondaryLabel" class="truncate text-xs text-jumbo-muted">
                {{ item.secondaryLabel }}
              </span>
            </span>
          </ComboboxItem>
        </ComboboxGroup>
      </template>
    </ComboboxViewport>
  </ComboboxContent>
</template>
