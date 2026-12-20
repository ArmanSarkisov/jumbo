import {
  GetStoreSuggestionsDocument,
  type GetStoreSuggestionsQuery,
} from '~/graphql/generated/graphql'

export const MIN_AUTOCOMPLETE_QUERY_LENGTH = 2

export type StoreSuggestion = GetStoreSuggestionsQuery['storeSuggestions'][number]

export function useStoreAutocomplete(debounceMs = 160) {
  const { execute } = useGraphqlClient()
  const suggestions = ref<StoreSuggestion[]>([])
  const isLoading = ref(false)
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let activeAbortController: AbortController | null = null
  let requestSequence = 0

  function abortInFlight() {
    if (activeAbortController) {
      activeAbortController.abort()
      activeAbortController = null
    }
  }

  function fetchSuggestions(rawQuery: string) {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    abortInFlight()

    const trimmed = rawQuery.trim()
    if (trimmed.length < MIN_AUTOCOMPLETE_QUERY_LENGTH) {
      requestSequence += 1
      suggestions.value = []
      isLoading.value = false
      return
    }

    isLoading.value = true
    const currentSeq = ++requestSequence

    debounceTimer = setTimeout(async () => {
      debounceTimer = null
      const controller = new AbortController()
      activeAbortController = controller

      try {
        const result = await execute(
          GetStoreSuggestionsDocument,
          { query: trimmed, limit: 8 },
          { signal: controller.signal },
        )
        if (!controller.signal.aborted && currentSeq === requestSequence) {
          suggestions.value = result.storeSuggestions
        }
      } catch {
        if (!controller.signal.aborted && currentSeq === requestSequence) {
          suggestions.value = []
        }
      } finally {
        if (activeAbortController === controller) {
          activeAbortController = null
        }
        if (!controller.signal.aborted && currentSeq === requestSequence) {
          isLoading.value = false
        }
      }
    }, debounceMs)
  }

  function clearSuggestions() {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    abortInFlight()
    requestSequence += 1
    suggestions.value = []
    isLoading.value = false
  }

  onBeforeUnmount(() => {
    if (debounceTimer) clearTimeout(debounceTimer)
    abortInFlight()
  })

  return {
    suggestions,
    isLoading,
    fetchSuggestions,
    clearSuggestions,
  }
}
