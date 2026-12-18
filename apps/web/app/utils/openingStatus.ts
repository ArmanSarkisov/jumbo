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

export type TranslatorFn = (key: string, params?: Record<string, string | number>) => string

/**
 * Formats a structured OpeningStatus into localized human-readable badge and detail text.
 * Example (EN): "Tomorrow at 09:00" / "Opens tomorrow at 09:00"
 * Example (NL): "Morgen om 09:00" / "Opent morgen om 09:00"
 */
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
  tone: 'open' | 'closed' | 'unknown'
  badgeLabel: string
  detailLabel: string | null
} {
  if (!status.hasOpeningHours) {
    return {
      tone: 'unknown',
      badgeLabel: t('status.closed'),
      detailLabel: t('status.hoursUnavailable'),
    }
  }

  if (status.isOpen) {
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
    badgeLabel: t('status.closed'),
    detailLabel: t('status.hoursUnavailable'),
  }
}
