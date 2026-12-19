export type ViewMode = 'list' | 'split' | 'map'

export const DEFAULT_PAGE_SIZE = 12
export const DEFAULT_VIEW_MODE: ViewMode = 'split'

export const VALID_PAGE_SIZES = [12, 24, 48] as const
export const VALID_VIEW_MODES: readonly ViewMode[] = ['list', 'split', 'map'] as const

export const PREFERENCE_COOKIE_KEYS = {
  pageSize: 'jumbo_page_size',
  viewMode: 'jumbo_view_mode',
} as const

export const LEGACY_STORAGE_KEYS = {
  pageSize: 'jumbo-store-locator:pageSize',
  viewMode: 'jumbo-store-locator:viewMode',
} as const

export function parseStoredPageSize(raw: string | number | null | undefined): number {
  if (raw == null || raw === '') return DEFAULT_PAGE_SIZE
  const parsed = typeof raw === 'number' ? raw : Number.parseInt(raw, 10)
  return (VALID_PAGE_SIZES as readonly number[]).includes(parsed)
    ? parsed
    : DEFAULT_PAGE_SIZE
}

export function parseStoredViewMode(raw: string | null | undefined): ViewMode {
  if (!raw) return DEFAULT_VIEW_MODE
  return (VALID_VIEW_MODES as readonly string[]).includes(raw)
    ? (raw as ViewMode)
    : DEFAULT_VIEW_MODE
}
