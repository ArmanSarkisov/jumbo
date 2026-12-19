export function useCopyToClipboard(resetDelayMs = 2000) {
  const copied = ref(false)
  let timer: ReturnType<typeof setTimeout> | null = null

  function reset() {
    copied.value = false
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  async function copy(text: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(text)
      copied.value = true
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        copied.value = false
        timer = null
      }, resetDelayMs)
    } catch {
      // Ignore clipboard rejection in restricted contexts
    }
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return {
    copied,
    copy,
    reset,
  }
}
