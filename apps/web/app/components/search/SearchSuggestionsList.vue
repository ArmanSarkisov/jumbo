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
    position="popper"
    :side-offset="6"
    class="z-40 w-[var(--reka-combobox-trigger-width)] overflow-hidden rounded-xl border border-[#E5E5E5] bg-white shadow-xl"
  >
    <ComboboxViewport
      :aria-label="t('search.suggestionsLabel')"
      class="max-h-80 overflow-y-auto p-1.5"
    >
      <div v-if="isLoading" class="px-3 py-3 text-sm text-[#525252]">
        {{ t('a11y.loadingStores') }}…
      </div>

      <template v-else>
        <ComboboxEmpty class="px-3 py-3 text-sm text-[#525252]">
          {{ t('search.noSuggestions') }}
        </ComboboxEmpty>

        <ComboboxGroup v-if="citySuggestions.length > 0" class="mb-1">
          <ComboboxLabel
            class="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#525252]"
          >
            {{ t('search.citiesGroup') }}
          </ComboboxLabel>
          <ComboboxItem
            v-for="item in citySuggestions"
            :key="item.id"
            :value="item"
            class="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm text-[#1A1A1A] outline-none data-[highlighted]:bg-[#FEF8E1] data-[highlighted]:text-[#1A1A1A]"
          >
            <span class="flex items-center gap-2.5 font-semibold">
              <MapPin class="h-4 w-4 shrink-0 text-[#1A1A1A]" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </span>
            <Badge v-if="item.matchCount != null" variant="muted">
              {{ t('search.storeCount', item.matchCount) }}
            </Badge>
          </ComboboxItem>
        </ComboboxGroup>

        <ComboboxGroup v-if="storeSuggestions.length > 0">
          <ComboboxLabel
            class="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#525252]"
          >
            {{ t('search.storesGroup') }}
          </ComboboxLabel>
          <ComboboxItem
            v-for="item in storeSuggestions"
            :key="item.id"
            :value="item"
            class="flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm text-[#1A1A1A] outline-none data-[highlighted]:bg-[#FEF8E1]"
          >
            <Building2 class="mt-0.5 h-4 w-4 shrink-0 text-[#525252]" aria-hidden="true" />
            <span class="flex min-w-0 flex-col">
              <span class="truncate font-semibold text-[#1A1A1A]">{{ item.label }}</span>
              <span v-if="item.secondaryLabel" class="truncate text-xs text-[#525252]">
                {{ item.secondaryLabel }}
              </span>
            </span>
          </ComboboxItem>
        </ComboboxGroup>
      </template>
    </ComboboxViewport>
  </ComboboxContent>
</template>
