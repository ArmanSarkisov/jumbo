/**
 * Validates an external URL before binding to an anchor `href`, blocking
 * unsafe protocols such as `javascript:` or `data:`.
 */
export function toSafeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null
  const trimmed = rawUrl.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null

  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.toString()
      : null
  } catch {
    return null
  }
}
