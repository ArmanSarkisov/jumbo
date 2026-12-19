import { getAutocompleteSuggestions } from '../domain/autocomplete.js'
import { filterStores, paginateStores } from '../domain/filter.js'
import { computeOpeningStatus, resolveEvaluationDate } from '../domain/openingHours.js'
import type { ParsedStore, WeeklyOpeningHours } from '../domain/types.js'
import type { GraphqlContext } from './context.js'
import type {
  QueryStoreArgs,
  QueryStoreFilterFacetsArgs,
  QueryStoreMapPinsArgs,
  QueryStoreSuggestionsArgs,
  QueryStoresArgs,
  SearchSuggestion,
  Store,
  StoreConnection,
  StoreFilterFacets,
  StoreMapPin,
  StoreOpeningIndex,
  WeeklyOpeningHours as GraphqlWeeklyOpeningHours,
} from './generated/resolvers-types.js'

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

function toGraphqlStore(store: ParsedStore, now: Date): Store {
  const status = computeOpeningStatus(store.openingHours, now)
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
      nextOpening: status.nextOpening
        ? {
            relation: status.nextOpening.relation,
            dayOfWeek: status.nextOpening.dayOfWeek,
            opensAt: status.nextOpening.opensAt,
            daysAhead: status.nextOpening.daysAhead,
            instant: status.nextOpening.instant,
          }
        : null,
    },
  }
}

export const resolvers = {
  Query: {
    stores(
      _parent: unknown,
      args: QueryStoresArgs,
      context: GraphqlContext,
    ): StoreConnection {
      const evalDate = args.at ? resolveEvaluationDate(args.at) : context.evaluationDate
      const filtered = filterStores(context.repository.getAll(), args.filter, evalDate)
      const paginated = paginateStores(filtered, args.page, args.pageSize)

      return {
        asOf: evalDate.toISOString(),
        scheduleVersion: context.repository.scheduleVersion,
        ...paginated,
        items: paginated.items.map((store) => toGraphqlStore(store, evalDate)),
      }
    },

    store(
      _parent: unknown,
      args: QueryStoreArgs,
      context: GraphqlContext,
    ): Store | null {
      const evalDate = args.at ? resolveEvaluationDate(args.at) : context.evaluationDate
      const found = context.repository.getById(args.storeId)
      return found ? toGraphqlStore(found, evalDate) : null
    },

    storeSuggestions(
      _parent: unknown,
      args: QueryStoreSuggestionsArgs,
      context: GraphqlContext,
    ): SearchSuggestion[] {
      return getAutocompleteSuggestions(
        context.repository.getAll(),
        args.query,
        args.limit,
      )
    },

    storeMapPins(
      _parent: unknown,
      args: QueryStoreMapPinsArgs,
      context: GraphqlContext,
    ): StoreMapPin[] {
      const evalDate = args.at ? resolveEvaluationDate(args.at) : context.evaluationDate
      const filtered = filterStores(context.repository.getAll(), args.filter, evalDate)

      const pins: StoreMapPin[] = []
      for (const store of filtered) {
        if (!store.coordinates) continue
        const status = computeOpeningStatus(store.openingHours, evalDate)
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
          nextOpening: status.nextOpening
            ? {
                relation: status.nextOpening.relation,
                dayOfWeek: status.nextOpening.dayOfWeek,
                opensAt: status.nextOpening.opensAt,
                daysAhead: status.nextOpening.daysAhead,
                instant: status.nextOpening.instant,
              }
            : null,
        })
      }
      return pins
    },

    storeFilterFacets(
      _parent: unknown,
      args: QueryStoreFilterFacetsArgs,
      context: GraphqlContext,
    ): StoreFilterFacets {
      const evalDate = args.at ? resolveEvaluationDate(args.at) : context.evaluationDate
      return context.repository.getFacets(evalDate)
    },

    storeOpeningIndex(
      _parent: unknown,
      _args: unknown,
      context: GraphqlContext,
    ): StoreOpeningIndex {
      return {
        scheduleVersion: context.repository.scheduleVersion,
        serverTime: context.evaluationDate.toISOString(),
        entries: context.repository.getAll().map((store) => ({
          storeId: store.storeId,
          openingHours: toGraphqlWeeklyHours(store.openingHours),
        })),
      }
    },

    serverTime(_parent: unknown, _args: unknown, context: GraphqlContext): string {
      return context.evaluationDate.toISOString()
    },
  },

  Store: {
    /**
     * Apollo Federation v2 entity reference resolver (`_entities` query).
     * Allows an upstream Apollo Router / Supergraph to join `Store` entities across subgraphs.
     */
    __resolveReference(
      reference: { storeId: string },
      context: GraphqlContext,
    ): Store | null {
      const found = context.repository.getById(reference.storeId)
      return found ? toGraphqlStore(found, context.evaluationDate) : null
    },
  },
}
