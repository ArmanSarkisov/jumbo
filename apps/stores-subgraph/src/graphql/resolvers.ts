import { createGraphQLError } from 'graphql-yoga'
import { SERVER_LIMITS } from '../config.js'
import { getAutocompleteSuggestions } from '../domain/autocomplete.js'
import { filterStores, paginateStores } from '../domain/filter.js'
import {
  createOpeningStatusEvaluator,
  parseAtOverrideMs,
  type OpeningStatusEvaluator,
} from '../domain/openingHours.js'
import type { NextOpening, ParsedStore, WeeklyOpeningHours } from '../domain/types.js'
import type {
  NextOpening as GraphqlNextOpening,
  Resolvers,
  Store,
  StoreFilterInput,
  StoreMapPin,
  WeeklyOpeningHours as GraphqlWeeklyOpeningHours,
} from './generated/resolvers-types.js'

function assertMaxLength(value: string | null | undefined, maxLength: number, fieldName: string) {
  if (value && value.length > maxLength) {
    throw createGraphQLError(
      `Argument "${fieldName}" exceeds maximum allowed length (${maxLength} characters).`,
      { extensions: { code: 'BAD_USER_INPUT' } },
    )
  }
}

function validateFilterInput(filter: StoreFilterInput | null | undefined) {
  if (!filter) return
  assertMaxLength(filter.query, SERVER_LIMITS.maxQueryLength, 'filter.query')
  assertMaxLength(filter.city, SERVER_LIMITS.maxCityLength, 'filter.city')
  if (filter.locationTypes && filter.locationTypes.length > SERVER_LIMITS.maxLocationTypes) {
    throw createGraphQLError(
      `Argument "filter.locationTypes" exceeds maximum allowed entries (${SERVER_LIMITS.maxLocationTypes}).`,
      { extensions: { code: 'BAD_USER_INPUT' } },
    )
  }
}

function resolveQueryEvaluationDate(
  at: string | null | undefined,
  fallback: Date,
): Date {
  if (!at || !at.trim()) {
    return fallback
  }

  const parsedMs = parseAtOverrideMs(at)
  if (parsedMs === null) {
    throw createGraphQLError('Invalid ISO-8601 timestamp for argument "at".', {
      extensions: { code: 'BAD_USER_INPUT' },
    })
  }

  return new Date(parsedMs)
}

function toGraphqlWeeklyHours(hours: WeeklyOpeningHours): GraphqlWeeklyOpeningHours {
  return {
    monday: hours.monday
      ? { opensAt: hours.monday.opensAt, closesAt: hours.monday.closesAt }
      : null,
    tuesday: hours.tuesday
      ? { opensAt: hours.tuesday.opensAt, closesAt: hours.tuesday.closesAt }
      : null,
    wednesday: hours.wednesday
      ? { opensAt: hours.wednesday.opensAt, closesAt: hours.wednesday.closesAt }
      : null,
    thursday: hours.thursday
      ? { opensAt: hours.thursday.opensAt, closesAt: hours.thursday.closesAt }
      : null,
    friday: hours.friday
      ? { opensAt: hours.friday.opensAt, closesAt: hours.friday.closesAt }
      : null,
    saturday: hours.saturday
      ? { opensAt: hours.saturday.opensAt, closesAt: hours.saturday.closesAt }
      : null,
    sunday: hours.sunday
      ? { opensAt: hours.sunday.opensAt, closesAt: hours.sunday.closesAt }
      : null,
  }
}

function mapNextOpening(nextOpening: NextOpening | null): GraphqlNextOpening | null {
  if (!nextOpening) return null
  return {
    relation: nextOpening.relation,
    dayOfWeek: nextOpening.dayOfWeek,
    opensAt: nextOpening.opensAt,
    daysAhead: nextOpening.daysAhead,
    instant: nextOpening.instant,
  }
}

function toGraphqlStore(store: ParsedStore, evaluator: OpeningStatusEvaluator): Store {
  const status = evaluator.evaluate(store.openingHours)
  return {
    storeId: store.storeId,
    complexNumber: store.complexNumber,
    name: store.name,
    websiteUrl: store.websiteUrl,
    address: store.address,
    coordinates: store.coordinates,
    facilities: store.facilities,
    commerce: store.commerce,
    openingHours: toGraphqlWeeklyHours(store.openingHours),
    openingStatus: {
      isOpen: status.isOpen,
      hasOpeningHours: status.hasOpeningHours,
      todayDay: status.todayDay,
      closesAt: status.closesAt,
      closesAtInstant: status.closesAtInstant,
      nextOpening: mapNextOpening(status.nextOpening),
    },
  }
}

export const resolvers: Resolvers = {
  Query: {
    stores(_parent, args, context) {
      validateFilterInput(args.filter)
      const evalDate = resolveQueryEvaluationDate(args.at, context.evaluationDate)
      const filtered = filterStores(context.repository.getAll(), args.filter, evalDate)
      const paginated = paginateStores(filtered, args.page, args.pageSize)
      const evaluator = createOpeningStatusEvaluator(evalDate.getTime())

      return {
        asOf: evalDate.toISOString(),
        scheduleVersion: context.repository.scheduleVersion,
        ...paginated,
        items: paginated.items.map((store) => toGraphqlStore(store, evaluator)),
      }
    },

    store(_parent, args, context) {
      assertMaxLength(args.storeId, SERVER_LIMITS.maxStoreIdLength, 'storeId')
      const evalDate = resolveQueryEvaluationDate(args.at, context.evaluationDate)
      const found = context.repository.getById(args.storeId)
      if (!found) return null
      const evaluator = createOpeningStatusEvaluator(evalDate.getTime())
      return toGraphqlStore(found, evaluator)
    },

    storeSuggestions(_parent, args, context) {
      assertMaxLength(args.query, SERVER_LIMITS.maxQueryLength, 'query')
      return getAutocompleteSuggestions(
        context.repository.getAll(),
        args.query,
        args.limit,
      )
    },

    storeMapPins(_parent, args, context) {
      validateFilterInput(args.filter)
      const evalDate = resolveQueryEvaluationDate(args.at, context.evaluationDate)
      const filterOpenNow = Boolean(args.filter?.openNow)
      const preFilter =
        args.filter && filterOpenNow
          ? { ...args.filter, openNow: false }
          : args.filter
      const filtered = filterStores(context.repository.getAll(), preFilter, evalDate)
      const evaluator = createOpeningStatusEvaluator(evalDate.getTime())

      const pins: StoreMapPin[] = []
      for (const store of filtered) {
        if (!store.coordinates) continue
        const status = evaluator.evaluate(store.openingHours)
        if (filterOpenNow && !status.isOpen) continue

        pins.push({
          storeId: store.storeId,
          name: store.name,
          displayCity: store.address.displayCity,
          formattedAddress: store.address.formattedAddress,
          locationType: store.facilities.locationType,
          latitude: store.coordinates.latitude,
          longitude: store.coordinates.longitude,
          isOpen: status.isOpen,
          hasOpeningHours: status.hasOpeningHours,
          closesAt: status.closesAt,
          closesAtInstant: status.closesAtInstant,
          nextOpening: mapNextOpening(status.nextOpening),
        })
      }
      return pins
    },

    storeFilterFacets(_parent, args, context) {
      const evalDate = resolveQueryEvaluationDate(args.at, context.evaluationDate)
      return context.repository.getFacets(evalDate)
    },

    storeOpeningIndex(_parent, _args, context) {
      return {
        scheduleVersion: context.repository.scheduleVersion,
        serverTime: context.evaluationDate.toISOString(),
        entries: context.repository.getAll().map((store) => ({
          storeId: store.storeId,
          openingHours: toGraphqlWeeklyHours(store.openingHours),
        })),
      }
    },

    serverTime(_parent, _args, context) {
      return context.evaluationDate.toISOString()
    },
  },

  Store: {
    /**
     * Apollo Federation v2 entity reference resolver (`_entities` query).
     * Allows an upstream Apollo Router / Supergraph to join `Store` entities across subgraphs.
     */
    __resolveReference(reference, context) {
      const found = context.repository.getById(reference.storeId)
      if (!found) return null
      const evaluator = createOpeningStatusEvaluator(context.evaluationDate.getTime())
      return toGraphqlStore(found, evaluator)
    },
  },
}
