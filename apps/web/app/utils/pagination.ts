export type PaginationToken = number | 'ellipsis'

/**
 * Generates a compact list of page numbers and ellipsis markers for accessible pagination.
 */
export function buildPaginationTokens(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): PaginationToken[] {
  if (totalPages <= 1) return [1]

  const clampedCurrent = Math.min(Math.max(1, currentPage), totalPages)
  const totalSlots = siblingCount * 2 + 5

  if (totalPages <= totalSlots) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const leftSibling = Math.max(clampedCurrent - siblingCount, 2)
  const rightSibling = Math.min(clampedCurrent + siblingCount, totalPages - 1)

  const showLeftEllipsis = leftSibling > 2
  const showRightEllipsis = rightSibling < totalPages - 1

  const tokens: PaginationToken[] = [1]

  if (showLeftEllipsis) {
    tokens.push('ellipsis')
  } else {
    for (let p = 2; p < leftSibling; p += 1) {
      tokens.push(p)
    }
  }

  for (let p = leftSibling; p <= rightSibling; p += 1) {
    tokens.push(p)
  }

  if (showRightEllipsis) {
    tokens.push('ellipsis')
  } else {
    for (let p = rightSibling + 1; p < totalPages; p += 1) {
      tokens.push(p)
    }
  }

  tokens.push(totalPages)
  return tokens
}

/**
 * Computes 1-based display bounds for paginated results, preventing inverted
 * ranges (e.g. "1–0" or "13–12") when live filtering empties the current page.
 */
export function computePaginationRange(
  page: number,
  pageSize: number,
  totalCount: number,
  visibleCount: number,
): { from: number; to: number } {
  if (totalCount <= 0 || visibleCount <= 0) {
    return { from: 0, to: 0 }
  }
  const from = (Math.max(1, page) - 1) * pageSize + 1
  const to = Math.min(totalCount, from + visibleCount - 1)
  return { from, to }
}
