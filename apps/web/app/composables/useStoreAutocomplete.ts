import {
  GetStoreSuggestionsDocument,
  type GetStoreSuggestionsQuery,
} from '~/graphql/generated/graphql'

export type StoreSuggestion = GetStoreSuggestionsQuery['storeSuggestions'][number]

export function useStoreAutocomplete() {
  const { execute } = useGraphqlClient()
  const suggestions = ref<StoreSuggestion[]>([])
  const isLoading = ref(false)
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let requestSequence = 0

  function fetchSuggestions(rawQuery: string) {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }

    const trimmed = rawQuery.trim()
    if (trimmed.length < 2) {
      requestSequence += 1
      suggestions.value = []
      isLoading.value = false
      return
    }

    isLoading.value = true
    const currentSeq = ++requestSequence

    debounceTimer = setTimeout(async () => {
      try {
        const result = await execute(GetStoreSuggestionsDocument, {
          query: trimmed,
          limit: 8,
        })
        if (currentSeq === requestSequence) {
          suggestions.value = result.storeSuggestions
        }
      } catch {
        if (currentSeq === requestSequence) {
          suggestions.value = []
        }
      } finally {
        if (currentSeq === requestSequence) {
          isLoading.value = false
        }
      }
    }, 160)
  }

  function clearSuggestions() {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    requestSequence += 1
    suggestions.value = []
    isLoading.value = false
  }

  onBeforeUnmount(() => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }
  })

  return {
    suggestions,
    isLoading,
    fetchSuggestions,
    clearSuggestions,
  }
}
