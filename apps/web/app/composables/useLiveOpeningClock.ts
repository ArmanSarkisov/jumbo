import { parseAtOverrideMs } from '@jumbo/opening-hours'
import { GetServerTimeDocument } from '~/graphql/generated/graphql'
import {
  createMinuteClockController,
  estimateServerClockOffsetMs,
  type MinuteClockController,
} from '~/utils/liveClock'

export interface UseLiveOpeningClockOptions {
  atOverride: Ref<string | null>
  initialAsOfIso: Ref<string | null>
  onBoundaryTick?: (effectiveNowMs: number) => void
  onVisibilityResume?: (effectiveNowMs: number) => void
  onOnlineReconnect?: (effectiveNowMs: number) => void
}

/**
 * Hydrates from SSR's `asOf` snapshot (zero hydration mismatch), then installs a single
 * minute-aligned client scheduler with server clock-skew correction, hidden-tab pausing,
 * offline tracking, and `?at=<ISO>` freeze/resume semantics.
 */
export function useLiveOpeningClock(options: UseLiveOpeningClockOptions) {
  const { execute } = useGraphqlClient()

  // Request-scoped Nuxt state: serialized from SSR so first client render matches server HTML 1:1
  const ssrAsOfMs = useState<number>('store-locator:ssrAsOfMs', () => {
    const parsedInitial = parseAtOverrideMs(options.initialAsOfIso.value)
    return parsedInitial ?? Date.now()
  })

  // Keep SSR state synced when SSR resolves initial stores snapshot
  if (import.meta.server && options.initialAsOfIso.value) {
    const parsed = parseAtOverrideMs(options.initialAsOfIso.value)
    if (parsed !== null) {
      ssrAsOfMs.value = parsed
    }
  }

  const clockMs = ref<number>(ssrAsOfMs.value)
  const isMounted = ref(false)
  const isOffline = ref(false)
  const clockOffsetMs = ref(0)

  const frozenOverrideMs = computed(() => parseAtOverrideMs(options.atOverride.value))
  const isFrozen = computed(() => frozenOverrideMs.value !== null)

  let controller: MinuteClockController | null = null
  let skewMeasured = false

  async function sampleServerClockSkew() {
    if (skewMeasured || isFrozen.value || isOffline.value) return
    skewMeasured = true
    try {
      const t0 = Date.now()
      const data = await execute(GetServerTimeDocument)
      const t1 = Date.now()
      const offset = estimateServerClockOffsetMs(t0, t1, data.serverTime)
      if (offset !== null) {
        clockOffsetMs.value = offset
        controller?.setOffsetMs(offset)
      }
    } catch {
      // Fall back silently to device clock if serverTime sample fails
      skewMeasured = false
    }
  }

  function syncFromSnapshotAsOf(asOfIso: string | null | undefined) {
    const parsed = parseAtOverrideMs(asOfIso)
    if (parsed === null) return
    if (!isMounted.value) {
      ssrAsOfMs.value = parsed
      clockMs.value = parsed
    } else if (isFrozen.value) {
      clockMs.value = parsed
    }
  }

  watch(frozenOverrideMs, (nextFrozen) => {
    if (!isMounted.value) {
      if (nextFrozen !== null) {
        clockMs.value = nextFrozen
      }
      return
    }
    controller?.setFrozenMs(nextFrozen)
    if (nextFrozen === null && !skewMeasured) {
      void sampleServerClockSkew()
    }
  })

  onMounted(() => {
    isMounted.value = true
    isOffline.value = typeof navigator !== 'undefined' ? !navigator.onLine : false

    controller = createMinuteClockController({
      isHidden: () => document.visibilityState === 'hidden',
      onTick: (effectiveMs) => {
        const previousMinute = Math.floor(clockMs.value / 60_000)
        clockMs.value = effectiveMs
        const currentMinute = Math.floor(effectiveMs / 60_000)
        if (currentMinute !== previousMinute) {
          options.onBoundaryTick?.(effectiveMs)
        }
      },
    })

    if (frozenOverrideMs.value !== null) {
      controller.setFrozenMs(frozenOverrideMs.value)
    }

    controller.start()

    if (!isFrozen.value) {
      void sampleServerClockSkew()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        controller?.pause()
      } else {
        controller?.resume()
        if (!isFrozen.value) {
          options.onVisibilityResume?.(controller?.getEffectiveNowMs() ?? Date.now())
        }
      }
    }

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || document.visibilityState === 'visible') {
        controller?.resume()
        if (!isFrozen.value) {
          options.onVisibilityResume?.(controller?.getEffectiveNowMs() ?? Date.now())
        }
      }
    }

    const handleOnline = () => {
      isOffline.value = false
      controller?.resume()
      if (!isFrozen.value) {
        skewMeasured = false
        void sampleServerClockSkew()
        options.onOnlineReconnect?.(controller?.getEffectiveNowMs() ?? Date.now())
      }
    }

    const handleOffline = () => {
      isOffline.value = true
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pageshow', handlePageShow)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    onBeforeUnmount(() => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      controller?.dispose()
      controller = null
    })
  })

  return {
    clockMs: readonly(clockMs),
    isFrozen,
    isMounted: readonly(isMounted),
    isOffline: readonly(isOffline),
    clockOffsetMs: readonly(clockOffsetMs),
    syncFromSnapshotAsOf,
  }
}
