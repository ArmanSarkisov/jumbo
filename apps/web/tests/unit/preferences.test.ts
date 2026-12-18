import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_VIEW_MODE,
  parseStoredPageSize,
  parseStoredViewMode,
} from '../../app/utils/preferences'

describe('user display preferences parsing', () => {
  it('accepts valid page sizes and falls back safely for invalid values', () => {
    expect(parseStoredPageSize('12')).toBe(12)
    expect(parseStoredPageSize('24')).toBe(24)
    expect(parseStoredPageSize('48')).toBe(48)
    expect(parseStoredPageSize('999')).toBe(DEFAULT_PAGE_SIZE)
    expect(parseStoredPageSize('abc')).toBe(DEFAULT_PAGE_SIZE)
    expect(parseStoredPageSize(null)).toBe(DEFAULT_PAGE_SIZE)
  })

  it('accepts valid view modes and falls back safely for invalid values', () => {
    expect(parseStoredViewMode('list')).toBe('list')
    expect(parseStoredViewMode('split')).toBe('split')
    expect(parseStoredViewMode('map')).toBe('map')
    expect(parseStoredViewMode('invalid')).toBe(DEFAULT_VIEW_MODE)
    expect(parseStoredViewMode(null)).toBe(DEFAULT_VIEW_MODE)
  })
})
