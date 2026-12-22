import { parseAtOverrideMs } from '@jumbo/opening-hours'
import {
  createMinuteClockController,
  type MinuteClockController,
} from '~/utils/liveClock'

export interface UseLiveOpeningClockOptions {
  atOverride: Ref<string | null>
  initialAsOfIso: Ref<string | null>
  onBoundaryTick?: (effectiveNowMs: number) => void
  onVisibilityResume?: (effectiveNowMs: number) => void
  onOnlineReconnect?: (effectiveNowMs: number) => void
}

export function useLiveOpeningClock(options: UseLiveOpeningClockOptions) {
  const ssrAsOfMs = useState<number>('store-locator:ssrAsOfMs', () => {
    const parsedInitial = parseAtOverrideMs(options.initialAsOfIso.value)
    return parsedInitial ?? Date.now()
  })

  if (import.meta.server && options.initialAsOfIso.value) {
    const parsed = parseAtOverrideMs(options.initialAsOfIso.value)
    if (parsed !== null) {
      ssrAsOfMs.value = parsed
    }
  }

  const clockMs = ref<number>(ssrAsOfMs.value)
  const isMounted = ref(false)
  const isOffline = ref(false)

  const frozenOverrideMs = computed(() => parseAtOverrideMs(options.atOverride.value))
  const isFrozen = computed(() => frozenOverrideMs.value !== null)

  let controller: MinuteClockController | null = null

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

  function setOffsetMs(nextOffsetMs: number) {
    if (!isMounted.value || isFrozen.value || !Number.isFinite(nextOffsetMs)) return
    controller?.setOffsetMs(nextOffsetMs)
  }

  watch(frozenOverrideMs, (nextFrozen) => {
    if (!isMounted.value) {
      if (nextFrozen !== null) {
        clockMs.value = nextFrozen
      }
      return
    }
    controller?.setFrozenMs(nextFrozen)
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
        if (!isFrozen.value && currentMinute > previousMinute) {
          options.onBoundaryTick?.(effectiveMs)
        }
      },
    })

    if (frozenOverrideMs.value !== null) {
      controller.setFrozenMs(frozenOverrideMs.value)
    }

    controller.start()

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
    syncFromSnapshotAsOf,
    setOffsetMs,
  }
}
