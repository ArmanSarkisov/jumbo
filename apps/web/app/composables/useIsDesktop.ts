const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'

/**
 * Tracks whether the viewport matches Tailwind's `lg` breakpoint (`>= 1024px`).
 * Defaults to `true` on SSR so desktop split layouts render without hydration CLS,
 * then updates cleanly on client mount and viewport resize.
 */
export function useIsDesktop() {
  const isDesktop = ref(true)
  const isViewportReady = ref(false)

  onMounted(() => {
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY)
    isDesktop.value = mediaQuery.matches
    isViewportReady.value = true

    const handleChange = (event: MediaQueryListEvent) => {
      isDesktop.value = event.matches
    }

    mediaQuery.addEventListener('change', handleChange)
    onBeforeUnmount(() => {
      mediaQuery.removeEventListener('change', handleChange)
    })
  })

  return {
    isDesktop: readonly(isDesktop),
    isViewportReady: readonly(isViewportReady),
  }
}
