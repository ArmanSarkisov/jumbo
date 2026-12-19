import type { Ref } from 'vue'

export function useResultsAnnouncement(params: {
  totalCount: Ref<number>
  rangeFrom: Ref<number>
  rangeTo: Ref<number>
  pending: Ref<boolean>
  debounceMs?: number
}) {
  const { totalCount, rangeFrom, rangeTo, pending, debounceMs = 220 } = params
  const { t } = useI18n()

  const announcement = ref('')
  let timer: ReturnType<typeof setTimeout> | null = null

  watch([totalCount, rangeFrom, rangeTo, pending], ([total, from, to, isPending]) => {
    if (isPending) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      announcement.value =
        total === 0
          ? t('a11y.noResultsAnnouncement')
          : t('a11y.resultsSummary', { from, to, total })
    }, debounceMs)
  })

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return { announcement }
}
