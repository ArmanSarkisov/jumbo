import type { DayOfWeek, OpeningRelation } from '~/graphql/generated/graphql'

export interface NextOpeningLike {
  relation: OpeningRelation
  dayOfWeek: DayOfWeek
  opensAt: string
}

export interface OpeningStatusLike {
  isOpen: boolean
  hasOpeningHours: boolean
  closesAt?: string | null
  nextOpening?: NextOpeningLike | null
}

export type OpeningDisplayState = 'open' | 'closed' | 'unknown'

export type TranslatorFn = (key: string, params?: Record<string, string | number>) => string

export function resolveOpeningDisplayState(
  status: Pick<OpeningStatusLike, 'isOpen' | 'hasOpeningHours'>,
): OpeningDisplayState {
  if (!status.hasOpeningHours) return 'unknown'
  return status.isOpen ? 'open' : 'closed'
}

export function formatNextOpeningWhen(
  nextOpening: NextOpeningLike,
  t: TranslatorFn,
): string {
  if (nextOpening.relation === 'TODAY') {
    return t('status.opensToday', { time: nextOpening.opensAt })
  }
  if (nextOpening.relation === 'TOMORROW') {
    return t('status.opensTomorrow', { time: nextOpening.opensAt })
  }
  const dayLabel = t(`days.${nextOpening.dayOfWeek}`)
  return t('status.opensOnDay', { day: dayLabel, time: nextOpening.opensAt })
}

export function formatOpeningStatusSummary(
  status: OpeningStatusLike,
  t: TranslatorFn,
): {
  tone: OpeningDisplayState
  badgeLabel: string
  detailLabel: string | null
} {
  const displayState = resolveOpeningDisplayState(status)

  if (displayState === 'unknown') {
    return {
      tone: 'unknown',
      badgeLabel: t('status.hoursUnavailable'),
      detailLabel: null,
    }
  }

  if (displayState === 'open') {
    return {
      tone: 'open',
      badgeLabel: t('status.openNow'),
      detailLabel: status.closesAt
        ? t('status.openUntil', { time: status.closesAt })
        : null,
    }
  }

  if (status.nextOpening) {
    const when = formatNextOpeningWhen(status.nextOpening, t)
    return {
      tone: 'closed',
      badgeLabel: t('status.closed'),
      detailLabel: t('status.opensPrefix', { when }),
    }
  }

  return {
    tone: 'unknown',
    badgeLabel: t('status.hoursUnavailable'),
    detailLabel: null,
  }
}
