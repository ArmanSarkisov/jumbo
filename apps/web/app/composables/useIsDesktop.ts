const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'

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
