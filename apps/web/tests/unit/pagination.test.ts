import { describe, expect, it } from 'vitest'
import { buildPaginationTokens, computePaginationRange } from '../../app/utils/pagination'

describe('buildPaginationTokens', () => {
  it('returns all pages when total pages fit within slots', () => {
    expect(buildPaginationTokens(1, 1)).toEqual([1])
    expect(buildPaginationTokens(3, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('shows right ellipsis near start and both ellipses in middle', () => {
    expect(buildPaginationTokens(1, 68)).toEqual([1, 2, 'ellipsis', 68])
    expect(buildPaginationTokens(10, 68)).toEqual([1, 'ellipsis', 9, 10, 11, 'ellipsis', 68])
    expect(buildPaginationTokens(68, 68)).toEqual([1, 'ellipsis', 67, 68])
  })
})

describe('computePaginationRange', () => {
  it('computes 1-based range for populated pages', () => {
    expect(computePaginationRange(1, 12, 806, 12)).toEqual({ from: 1, to: 12 })
    expect(computePaginationRange(2, 12, 14, 2)).toEqual({ from: 13, to: 14 })
    expect(computePaginationRange(68, 12, 806, 2)).toEqual({ from: 805, to: 806 })
    expect(computePaginationRange(13, 12, 156, 12)).toEqual({ from: 145, to: 156 })
  })

  it('clamps out-of-range requested pages without producing inverted ranges', () => {
    expect(computePaginationRange(999, 12, 806, 2)).toEqual({ from: 805, to: 806 })
    expect(computePaginationRange(47, 12, 156, 12)).toEqual({ from: 145, to: 156 })
    expect(computePaginationRange(0, 12, 806, 12)).toEqual({ from: 1, to: 12 })
  })

  it('returns 0–0 instead of inverted 1–0 or 13–12 when visibleCount drops to 0', () => {
    expect(computePaginationRange(1, 12, 12, 0)).toEqual({ from: 0, to: 0 })
    expect(computePaginationRange(2, 12, 24, 0)).toEqual({ from: 0, to: 0 })
    expect(computePaginationRange(1, 12, 0, 0)).toEqual({ from: 0, to: 0 })
  })
})
