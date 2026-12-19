const MINUTE_MS = 60_000
const MAX_TRUSTED_RTT_MS = 10_000
const CLOCK_SKEW_DEADBAND_MS = 500

/**
 * Returns milliseconds until the next exact wall-clock minute boundary (`:00.000`).
 * Always returns a value in `[1, 60_000]`.
 */
export function msUntilNextMinute(effectiveNowMs: number): number {
  const remainder = ((effectiveNowMs % MINUTE_MS) + MINUTE_MS) % MINUTE_MS
  return remainder === 0 ? MINUTE_MS : MINUTE_MS - remainder
}

/**
 * Estimates `(serverTime - clientTime)` in milliseconds using the HTTP request midpoint.
 * Returns `null` if the server timestamp is invalid or RTT is too noisy (> 10s).
 */
export function estimateServerClockOffsetMs(
  requestStartMs: number,
  requestEndMs: number,
  serverIso: string,
): number | null {
  const serverMs = Date.parse(serverIso)
  if (!Number.isFinite(serverMs)) return null
  const rttMs = requestEndMs - requestStartMs
  if (rttMs < 0 || rttMs > MAX_TRUSTED_RTT_MS) return null
  const midpointMs = requestStartMs + rttMs / 2
  const rawOffsetMs = Math.round(serverMs - midpointMs)
  return Math.abs(rawOffsetMs) < CLOCK_SKEW_DEADBAND_MS ? 0 : rawOffsetMs
}

export interface MinuteClockOptions {
  now?: () => number
  isHidden?: () => boolean
  setTimer?: (cb: () => void, delayMs: number) => ReturnType<typeof setTimeout>
  clearTimer?: (handle: ReturnType<typeof setTimeout>) => void
  onTick: (effectiveNowMs: number) => void
}

export interface MinuteClockController {
  start(): void
  pause(): void
  resume(): void
  setOffsetMs(offsetMs: number): void
  setFrozenMs(frozenMs: number | null): void
  getEffectiveNowMs(): number
  isRunning(): boolean
  dispose(): void
}

/**
 * Single minute-aligned clock scheduler:
 * - Re-reads `now()` on every wake to eliminate setInterval drift.
 * - Applies server clock-skew offset to both boundary alignment and emitted timestamps.
 * - Cancels timers while hidden or frozen (`?at=<ISO>`), and reconciles immediately on resume.
 */
export function createMinuteClockController(
  options: MinuteClockOptions,
): MinuteClockController {
  const now = options.now ?? (() => Date.now())
  const isHidden = options.isHidden ?? (() => false)
  const setTimer = options.setTimer ?? ((cb, ms) => setTimeout(cb, ms))
  const clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle))

  let offsetMs = 0
  let frozenMs: number | null = null
  let timerHandle: ReturnType<typeof setTimeout> | null = null
  let active = false
  let disposed = false

  function getEffectiveNowMs(): number {
    if (frozenMs !== null) return frozenMs
    return now() + offsetMs
  }

  function cancelPendingTimer() {
    if (timerHandle !== null) {
      clearTimer(timerHandle)
      timerHandle = null
    }
  }

  function scheduleNext() {
    cancelPendingTimer()
    if (disposed || !active || frozenMs !== null || isHidden()) {
      return
    }
    const delayMs = msUntilNextMinute(getEffectiveNowMs())
    timerHandle = setTimer(() => {
      timerHandle = null
      if (disposed || !active || frozenMs !== null || isHidden()) {
        return
      }
      const currentEffectiveMs = getEffectiveNowMs()
      options.onTick(currentEffectiveMs)
      scheduleNext()
    }, delayMs)
  }

  return {
    start() {
      if (disposed) return
      active = true
      if (frozenMs !== null) {
        cancelPendingTimer()
        options.onTick(frozenMs)
        return
      }
      if (!isHidden()) {
        options.onTick(getEffectiveNowMs())
        scheduleNext()
      }
    },

    pause() {
      cancelPendingTimer()
    },

    resume() {
      if (disposed || !active) return
      if (frozenMs !== null) {
        cancelPendingTimer()
        options.onTick(frozenMs)
        return
      }
      if (isHidden()) {
        cancelPendingTimer()
        return
      }
      options.onTick(getEffectiveNowMs())
      scheduleNext()
    },

    setOffsetMs(nextOffsetMs: number) {
      if (!Number.isFinite(nextOffsetMs)) return
      offsetMs = nextOffsetMs
      if (active && frozenMs === null && !isHidden()) {
        options.onTick(getEffectiveNowMs())
        scheduleNext()
      }
    },

    setFrozenMs(nextFrozenMs: number | null) {
      frozenMs = nextFrozenMs
      if (!active || disposed) return
      if (frozenMs !== null) {
        cancelPendingTimer()
        options.onTick(frozenMs)
      } else if (!isHidden()) {
        options.onTick(getEffectiveNowMs())
        scheduleNext()
      }
    },

    getEffectiveNowMs,

    isRunning() {
      return timerHandle !== null
    },

    dispose() {
      disposed = true
      active = false
      cancelPendingTimer()
    },
  }
}
