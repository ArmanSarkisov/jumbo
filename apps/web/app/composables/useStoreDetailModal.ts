import type { ComputedRef, Ref } from 'vue'
import { GetStoreByIdDocument } from '~/graphql/generated/graphql'
import { applyLiveStatusToStore, type StoreCardItem } from '~/utils/liveStoreStatus'

export interface UseStoreDetailModalOptions {
  atOverride: ComputedRef<string | null>
  clockMs: Readonly<Ref<number>>
  isMounted: Readonly<Ref<boolean>>
  findLoadedStore: (storeId: string) => StoreCardItem | undefined
}

/**
 * Manages the store detail modal entity independently from the active list page
 * so an open dialog stays visible and updates live even if the store closes and leaves
 * an active `openNow` filtered list. Also surfaces fetch errors cleanly.
 */
export function useStoreDetailModal(options: UseStoreDetailModalOptions) {
  const { atOverride, clockMs, isMounted, findLoadedStore } = options
  const { execute } = useGraphqlClient()

  const detailEntity = shallowRef<StoreCardItem | null>(null)
  const detailError = ref(false)
  const failedStoreId = ref<string | null>(null)
  let abortController: AbortController | null = null

  const detailStore = computed<StoreCardItem | null>(() => {
    const entity = detailEntity.value
    if (!entity) return null
    return isMounted.value ? applyLiveStatusToStore(entity, clockMs.value) : entity
  })

  const isDialogOpen = computed(() => detailStore.value !== null || detailError.value)

  function openStoreDetails(store: StoreCardItem) {
    abortController?.abort()
    detailError.value = false
    failedStoreId.value = null
    detailEntity.value = store
  }

  async function openStoreDetailsById(storeId: string) {
    const existing = findLoadedStore(storeId)
    if (existing) {
      openStoreDetails(existing)
      return
    }

    abortController?.abort()
    abortController = new AbortController()
    const signal = abortController.signal
    detailError.value = false
    failedStoreId.value = storeId

    try {
      const result = await execute(
        GetStoreByIdDocument,
        { storeId, at: atOverride.value },
        { signal },
      )
      if (signal.aborted) return

      if (result.store) {
        detailEntity.value = result.store
        detailError.value = false
        failedStoreId.value = null
      } else {
        detailEntity.value = null
        detailError.value = true
      }
    } catch {
      if (signal.aborted) return
      detailEntity.value = null
      detailError.value = true
    }
  }

  function retryStoreDetails() {
    if (failedStoreId.value) {
      void openStoreDetailsById(failedStoreId.value)
    }
  }

  function closeStoreDetails() {
    abortController?.abort()
    detailEntity.value = null
    detailError.value = false
    failedStoreId.value = null
  }

  onBeforeUnmount(() => {
    abortController?.abort()
  })

  return {
    detailStore,
    detailError: readonly(detailError),
    isDialogOpen,
    openStoreDetails,
    openStoreDetailsById,
    retryStoreDetails,
    closeStoreDetails,
  }
}
