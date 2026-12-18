import { getAutocompleteSuggestions } from '../domain/autocomplete.js'
import { filterStores, paginateStores } from '../domain/filter.js'
import { computeOpeningStatus, resolveEvaluationDate } from '../domain/openingHours.js'
import type { ParsedStore } from '../domain/types.js'
import type { GraphqlContext } from './context.js'
import type {
  QueryStoreArgs,
  QueryStoreFilterFacetsArgs,
  QueryStoreMapPinsArgs,
  QueryStoreSuggestionsArgs,
  QueryStoresArgs,
  Store,
  StoreConnection,
  StoreFilterFacets,
  StoreMapPin,
  SearchSuggestion,
} from './generated/resolvers-types.js'

function toGraphqlStore(store: ParsedStore, now: Date): Store {
  return {
    storeId: store.storeId,
    complexNumber: store.complexNumber,
    name: store.name,
    websiteUrl: store.websiteUrl,
    address: store.address,
    coordinates: store.coordinates,
    facilities: store.facilities,
    commerce: store.commerce,
    openingHours: {
      monday: store.openingHours.monday
        ? {
            opensAt: store.openingHours.monday.opensAt,
            closesAt: store.openingHours.monday.closesAt,
          }
        : null,
      tuesday: store.openingHours.tuesday
        ? {
            opensAt: store.openingHours.tuesday.opensAt,
            closesAt: store.openingHours.tuesday.closesAt,
          }
        : null,
      wednesday: store.openingHours.wednesday
        ? {
            opensAt: store.openingHours.wednesday.opensAt,
            closesAt: store.openingHours.wednesday.closesAt,
          }
        : null,
      thursday: store.openingHours.thursday
        ? {
            opensAt: store.openingHours.thursday.opensAt,
            closesAt: store.openingHours.thursday.closesAt,
          }
        : null,
      friday: store.openingHours.friday
        ? {
            opensAt: store.openingHours.friday.opensAt,
            closesAt: store.openingHours.friday.closesAt,
          }
        : null,
      saturday: store.openingHours.saturday
        ? {
            opensAt: store.openingHours.saturday.opensAt,
            closesAt: store.openingHours.saturday.closesAt,
          }
        : null,
      sunday: store.openingHours.sunday
        ? {
            opensAt: store.openingHours.sunday.opensAt,
            closesAt: store.openingHours.sunday.closesAt,
          }
        : null,
    },
    openingStatus: computeOpeningStatus(store.openingHours, now),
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
          nextOpening: status.nextOpening,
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
