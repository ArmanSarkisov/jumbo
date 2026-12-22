import { calculateOpeningStatus } from '@jumbo/opening-hours'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMinuteClockController,
  estimateServerClockOffsetMs,
  msUntilNextMinute,
} from '../../app/utils/liveClock'

describe('minute-aligned live clock controller', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('aligns wakes to exact minute boundaries (20:58:43 -> 20:59:00 -> 21:00:00)', () => {
    const hours = {
      monday: { opensAt: '08:00', closesAt: '21:00' },
      tuesday: { opensAt: '08:00', closesAt: '21:00' },
    }

    vi.setSystemTime(new Date('2026-01-12T19:58:43.000Z'))
    const ticks: number[] = []
    const controller = createMinuteClockController({
      onTick: (ms) => ticks.push(ms),
    })

    controller.start()
    expect(ticks).toHaveLength(1)
    expect(calculateOpeningStatus(hours, ticks[0]!).isOpen).toBe(true)

    vi.advanceTimersByTime(16_999)
    expect(ticks).toHaveLength(1)

    vi.advanceTimersByTime(1)
    expect(ticks).toHaveLength(2)
    expect(new Date(ticks[1]!).toISOString()).toBe('2026-01-12T19:59:00.000Z')
    expect(calculateOpeningStatus(hours, ticks[1]!).isOpen).toBe(true)

    vi.advanceTimersByTime(59_999)
    expect(ticks).toHaveLength(2)
    expect(calculateOpeningStatus(hours, Date.now()).isOpen).toBe(true)

    vi.advanceTimersByTime(1)
    expect(ticks).toHaveLength(3)
    expect(new Date(ticks[2]!).toISOString()).toBe('2026-01-12T20:00:00.000Z')
    const closedStatus = calculateOpeningStatus(hours, ticks[2]!)
    expect(closedStatus.isOpen).toBe(false)
    expect(closedStatus.nextOpening?.relation).toBe('TOMORROW')

    controller.dispose()
  })

  it('estimates server clock skew via request midpoint and applies it to boundary alignment', () => {
    const t0 = Date.parse('2026-01-12T19:58:43.000Z')
    const t1 = Date.parse('2026-01-12T19:58:43.100Z')
    const offset = estimateServerClockOffsetMs(t0, t1, '2026-01-12T19:58:48.050Z')
    expect(offset).toBe(5000)

    expect(estimateServerClockOffsetMs(t0, t0 + 15_000, '2026-01-12T19:58:48.000Z')).toBeNull()

    vi.setSystemTime(new Date('2026-01-12T19:58:43.000Z'))
    const ticks: number[] = []
    const controller = createMinuteClockController({
      onTick: (ms) => ticks.push(ms),
    })

    controller.start()
    controller.setOffsetMs(5000)
    expect(msUntilNextMinute(controller.getEffectiveNowMs())).toBe(12_000)

    vi.advanceTimersByTime(12_000)
    expect(new Date(ticks[ticks.length - 1]!).toISOString()).toBe('2026-01-12T19:59:00.000Z')
    controller.dispose()
  })

  it('pauses timers while tab is hidden and reconciles once immediately on return', () => {
    vi.setSystemTime(new Date('2026-01-12T19:58:30.000Z'))
    let hidden = false
    const ticks: number[] = []

    const controller = createMinuteClockController({
      isHidden: () => hidden,
      onTick: (ms) => ticks.push(ms),
    })

    controller.start()
    expect(ticks).toHaveLength(1)
    expect(controller.isRunning()).toBe(true)

    hidden = true
    controller.pause()
    expect(controller.isRunning()).toBe(false)

    vi.advanceTimersByTime(10 * 60_000)
    expect(ticks).toHaveLength(1)

    hidden = false
    controller.resume()
    expect(ticks).toHaveLength(2)
    expect(new Date(ticks[1]!).toISOString()).toBe('2026-01-12T20:08:30.000Z')
    expect(controller.isRunning()).toBe(true)

    controller.dispose()
  })

  it('freezes timers when ?at=<ISO> override is active and restores a single timer on resume', () => {
    vi.setSystemTime(new Date('2026-01-12T19:58:30.000Z'))
    const ticks: number[] = []
    const controller = createMinuteClockController({
      onTick: (ms) => ticks.push(ms),
    })

    controller.start()
    expect(controller.isRunning()).toBe(true)

    const frozenA = Date.parse('2026-01-12T11:00:00.000Z')
    controller.setFrozenMs(frozenA)
    expect(controller.isRunning()).toBe(false)
    expect(ticks[ticks.length - 1]).toBe(frozenA)

    const frozenB = Date.parse('2026-01-12T22:00:00.000Z')
    controller.setFrozenMs(frozenB)
    expect(controller.isRunning()).toBe(false)
    expect(ticks[ticks.length - 1]).toBe(frozenB)

    const countWhileFrozen = ticks.length
    vi.advanceTimersByTime(5 * 60_000)
    expect(ticks).toHaveLength(countWhileFrozen)

    controller.setFrozenMs(null)
    expect(controller.isRunning()).toBe(true)
    expect(ticks).toHaveLength(countWhileFrozen + 1)

    vi.advanceTimersByTime(30_000)
    expect(ticks).toHaveLength(countWhileFrozen + 2)

    controller.dispose()
    expect(controller.isRunning()).toBe(false)
  })
})
