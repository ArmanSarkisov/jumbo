import { describe, expect, it } from 'vitest'
import { buildPaginationTokens } from '../../app/utils/pagination'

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
