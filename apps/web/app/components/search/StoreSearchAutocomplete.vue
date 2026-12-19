<script setup lang="ts">
import { Search, X } from 'lucide-vue-next'
import { ComboboxAnchor, ComboboxInput, ComboboxRoot } from 'reka-ui'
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
const hasUserHighlightedOption = ref(false)
let selectedInCurrentTurn = false

watch(
  () => props.modelValue,
  (next) => {
    if (next !== searchText.value) {
      searchText.value = next
    }
  },
)

watch(isOpen, (open) => {
  if (!open) {
    hasUserHighlightedOption.value = false
  }
})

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
  hasUserHighlightedOption.value = false
  emit('update:modelValue', nextTerm)
  fetchSuggestions(nextTerm)
  isOpen.value = nextTerm.trim().length >= 2
}

function handleSuggestionSelect(item: StoreSuggestion | null) {
  if (!item) return
  selectedInCurrentTurn = true
  queueMicrotask(() => {
    selectedInCurrentTurn = false
  })

  isOpen.value = false
  hasUserHighlightedOption.value = false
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
  if (selectedInCurrentTurn) {
    selectedInCurrentTurn = false
    return
  }
  isOpen.value = false
  hasUserHighlightedOption.value = false
  clearSuggestions()
  emit('submit', searchText.value.trim())
}

function handleInputKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (showDropdown.value && suggestions.value.length > 0) {
      hasUserHighlightedOption.value = true
    }
    return
  }

  if (event.key === 'Enter') {
    // IME-safe Enter handling (Chrome/Firefox/Safari keyCode 229 fallback)
    if (event.isComposing || event.keyCode === 229) {
      event.preventDefault()
      return
    }
    // Only let Reka UI select a suggestion when the user explicitly navigated the list
    if (!showDropdown.value || suggestions.value.length === 0 || !hasUserHighlightedOption.value) {
      event.preventDefault()
      event.stopPropagation()
      handleFormSubmit()
    }
  } else if (event.key === 'Escape') {
    isOpen.value = false
    hasUserHighlightedOption.value = false
  }
}

function handleClear() {
  searchText.value = ''
  selectedSuggestion.value = null
  isOpen.value = false
  hasUserHighlightedOption.value = false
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
    <label :for="inputId" class="mb-1.5 block text-sm font-semibold text-jumbo-ink">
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
          class="relative flex flex-1 items-center rounded-xl border-2 border-jumbo-ink/15 bg-white shadow-xs transition-colors focus-within:border-jumbo-ink"
        >
          <Search
            class="pointer-events-none ml-3.5 h-5 w-5 shrink-0 text-jumbo-muted"
            aria-hidden="true"
          />
          <ComboboxInput
            :id="inputId"
            :model-value="searchText"
            type="search"
            autocomplete="off"
            :placeholder="t('search.placeholder')"
            class="min-h-12 w-full bg-transparent px-3 py-2.5 text-base text-jumbo-ink placeholder:text-[#737373] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            @update:model-value="handleSearchTermChange"
            @focus="isOpen = searchText.trim().length >= 2 && suggestions.length > 0"
            @keydown.capture="handleInputKeydown"
          />
          <button
            v-if="searchText.length > 0"
            type="button"
            :aria-label="t('a11y.clearSearch')"
            class="mr-2 inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg text-jumbo-muted transition-colors hover:bg-jumbo-surface hover:text-jumbo-ink"
            @click="handleClear"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <Button
          type="submit"
          variant="dark"
          size="lg"
          class="shrink-0 shadow-xs"
        >
          <Search class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('search.submit') }}</span>
        </Button>
      </ComboboxAnchor>

      <SearchSuggestionsList
        v-if="showDropdown"
        :is-loading="isLoading"
        :city-suggestions="citySuggestions"
        :store-suggestions="storeSuggestions"
      />
    </ComboboxRoot>
  </form>
</template>
