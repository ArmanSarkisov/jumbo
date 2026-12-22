import { describe, expect, it } from 'vitest'
import en from '../../i18n/locales/en.json'
import nl from '../../i18n/locales/nl.json'
import {
  formatOpeningStatusSummary,
  resolveOpeningDisplayState,
} from '../../app/utils/openingStatus'

function makeTranslator(messages: Record<string, unknown>) {
  return (key: string, params?: Record<string, string | number>): string => {
    const value = key.split('.').reduce<unknown>((acc, part) => {
      if (acc && typeof acc === 'object' && part in acc) {
        return (acc as Record<string, unknown>)[part]
      }
      return key
    }, messages)

    if (typeof value !== 'string') return key
    if (!params) return value
    return value.replace(/\{(\w+)\}/g, (_, token: string) => String(params[token] ?? `{${token}}`))
  }
}

describe('openingStatus localized formatting', () => {
  const tEn = makeTranslator(en)
  const tNl = makeTranslator(nl)

  it('formats open stores with closing time in EN and NL', () => {
    const status = {
      isOpen: true,
      hasOpeningHours: true,
      closesAt: '21:00',
      nextOpening: null,
    }

    expect(formatOpeningStatusSummary(status, tEn)).toEqual({
      tone: 'open',
      badgeLabel: 'Open now',
      detailLabel: 'Open until 21:00',
    })

    expect(formatOpeningStatusSummary(status, tNl)).toEqual({
      tone: 'open',
      badgeLabel: 'Nu geopend',
      detailLabel: 'Geopend tot 21:00',
    })
  })

  it('formats closed stores opening tomorrow in EN and NL', () => {
    const status = {
      isOpen: false,
      hasOpeningHours: true,
      closesAt: null,
      nextOpening: {
        relation: 'TOMORROW' as const,
        dayOfWeek: 'TUESDAY' as const,
        opensAt: '09:00',
      },
    }

    expect(formatOpeningStatusSummary(status, tEn)).toEqual({
      tone: 'closed',
      badgeLabel: 'Closed',
      detailLabel: 'Opens Tomorrow at 09:00',
    })

    expect(formatOpeningStatusSummary(status, tNl)).toEqual({
      tone: 'closed',
      badgeLabel: 'Gesloten',
      detailLabel: 'Opent Morgen om 09:00',
    })
  })

  it('formats closed stores opening on a later day of the week', () => {
    const status = {
      isOpen: false,
      hasOpeningHours: true,
      closesAt: null,
      nextOpening: {
        relation: 'UPCOMING_DAY' as const,
        dayOfWeek: 'MONDAY' as const,
        opensAt: '08:00',
      },
    }

    expect(formatOpeningStatusSummary(status, tEn).detailLabel).toBe('Opens Monday at 08:00')
    expect(formatOpeningStatusSummary(status, tNl).detailLabel).toBe('Opent Maandag om 08:00')
  })

  it('distinguishes unknown opening hours from confirmed closures in both EN and NL', () => {
    const status = {
      isOpen: false,
      hasOpeningHours: false,
      closesAt: null,
      nextOpening: null,
    }

    expect(resolveOpeningDisplayState(status)).toBe('unknown')
    expect(resolveOpeningDisplayState({ isOpen: true, hasOpeningHours: true })).toBe('open')
    expect(resolveOpeningDisplayState({ isOpen: false, hasOpeningHours: true })).toBe('closed')

    expect(formatOpeningStatusSummary(status, tEn)).toEqual({
      tone: 'unknown',
      badgeLabel: 'Opening hours unavailable',
      detailLabel: null,
    })

    expect(formatOpeningStatusSummary(status, tNl)).toEqual({
      tone: 'unknown',
      badgeLabel: 'Openingstijden niet beschikbaar',
      detailLabel: null,
    })
  })
})
