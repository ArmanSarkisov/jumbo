<script setup lang="ts">
import { Building2, MapPin, Search, X } from 'lucide-vue-next'
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxRoot,
  ComboboxViewport,
} from 'reka-ui'
import type { StoreSuggestion } from '~/composables/useStoreAutocomplete'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: [query: string]
  selectCity: [city: string]
  selectStore: [storeId: string, label: string]
  clear: []
}>()

const { t } = useI18n()
const inputId = useId()
const { suggestions, isLoading, fetchSuggestions, clearSuggestions } = useStoreAutocomplete()

const searchText = ref(props.modelValue)
const isOpen = ref(false)
const selectedSuggestion = ref<StoreSuggestion | null>(null)
let suppressNextFormSubmit = false

watch(
  () => props.modelValue,
  (next) => {
    if (next !== searchText.value) {
      searchText.value = next
    }
  },
)

const citySuggestions = computed(() =>
  suggestions.value.filter((item) => item.kind === 'CITY'),
)

const storeSuggestions = computed(() =>
  suggestions.value.filter((item) => item.kind === 'STORE'),
)

const showDropdown = computed(
  () => isOpen.value && searchText.value.trim().length >= 2,
)

function handleSearchTermChange(nextTerm: string) {
  searchText.value = nextTerm
  emit('update:modelValue', nextTerm)
  fetchSuggestions(nextTerm)
  isOpen.value = nextTerm.trim().length >= 2
}

function handleSuggestionSelect(item: StoreSuggestion | null) {
  if (!item) return
  suppressNextFormSubmit = true
  setTimeout(() => {
    suppressNextFormSubmit = false
  }, 50)

  isOpen.value = false
  clearSuggestions()
  selectedSuggestion.value = null

  if (item.kind === 'CITY' && item.city) {
    searchText.value = ''
    emit('update:modelValue', '')
    emit('selectCity', item.city)
    return
  }

  if (item.kind === 'STORE' && item.storeId) {
    searchText.value = item.label
    emit('update:modelValue', item.label)
    emit('selectStore', item.storeId, item.label)
  }
}

function handleFormSubmit() {
  if (suppressNextFormSubmit) {
    suppressNextFormSubmit = false
    return
  }
  isOpen.value = false
  clearSuggestions()
  emit('submit', searchText.value.trim())
}

function handleInputKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    // IME-safe Enter handling (Chrome/Firefox/Safari keyCode 229 fallback)
    if (event.isComposing || event.keyCode === 229) {
      event.preventDefault()
      return
    }
    // If no combobox item is highlighted/open, submit the free-text search directly
    if (!showDropdown.value || suggestions.value.length === 0) {
      event.preventDefault()
      handleFormSubmit()
    }
  } else if (event.key === 'Escape') {
    isOpen.value = false
  }
}

function handleClear() {
  searchText.value = ''
  selectedSuggestion.value = null
  isOpen.value = false
  clearSuggestions()
  emit('update:modelValue', '')
  emit('clear')
}
</script>

<template>
  <form
    role="search"
    class="relative w-full"
    @submit.prevent="handleFormSubmit"
  >
    <label :for="inputId" class="mb-1.5 block text-sm font-semibold text-[#1A1A1A]">
      {{ t('search.label') }}
    </label>

    <ComboboxRoot
      v-model="selectedSuggestion"
      v-model:open="isOpen"
      :ignore-filter="true"
      :reset-search-term-on-blur="false"
      :reset-search-term-on-select="false"
      class="relative"
      @update:model-value="handleSuggestionSelect"
    >
      <ComboboxAnchor class="flex w-full items-stretch gap-2">
        <div
          class="relative flex flex-1 items-center rounded-xl border-2 border-[#1A1A1A]/15 bg-white shadow-xs transition-colors focus-within:border-[#1A1A1A]"
        >
          <Search
            class="pointer-events-none ml-3.5 h-5 w-5 shrink-0 text-[#525252]"
            aria-hidden="true"
          />
          <ComboboxInput
            :id="inputId"
            :model-value="searchText"
            type="search"
            autocomplete="off"
            :placeholder="t('search.placeholder')"
            class="min-h-12 w-full bg-transparent px-3 py-2.5 text-base text-[#1A1A1A] placeholder:text-[#737373] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            @update:model-value="handleSearchTermChange"
            @focus="isOpen = searchText.trim().length >= 2 && suggestions.length > 0"
            @keydown="handleInputKeydown"
          />
          <button
            v-if="searchText.length > 0"
            type="button"
            :aria-label="t('a11y.clearSearch')"
            class="mr-2 inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#1A1A1A]"
            @click="handleClear"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="submit"
          class="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1A1A1A] px-5 text-sm font-bold text-[#FDC513] shadow-xs transition-colors hover:bg-[#2C2C2C] sm:px-6 sm:text-base"
        >
          <Search class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('search.submit') }}</span>
        </button>
      </ComboboxAnchor>

      <ComboboxContent
        v-if="showDropdown"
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
                <span
                  v-if="item.matchCount != null"
                  class="rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-xs font-semibold text-[#525252]"
                >
                  {{ t('search.storeCount', item.matchCount) }}
                </span>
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
    </ComboboxRoot>
  </form>
</template>
