/* eslint-disable */
import type { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type DayOfWeek =
  | 'FRIDAY'
  | 'MONDAY'
  | 'SATURDAY'
  | 'SUNDAY'
  | 'THURSDAY'
  | 'TUESDAY'
  | 'WEDNESDAY';

export type LocationType =
  | 'HUB'
  | 'PICK_UP_POINT'
  | 'SPK'
  | 'SUPERMARKET'
  | 'SUPERMARKET_PICK_UP_POINT'
  | 'VIRTUAL';

export type OpeningRelation =
  | 'TODAY'
  | 'TOMORROW'
  | 'UPCOMING_DAY';

export type ParkingType =
  | 'FREE'
  | 'NO_INFO'
  | 'PAID'
  | 'ZONE';

export type PickUpType =
  | 'INSIDE'
  | 'NONE'
  | 'OUTSIDE';

export type StoreFilterInput = {
  city?: string | null | undefined;
  collection?: boolean | null | undefined;
  flowers?: boolean | null | undefined;
  freeParking?: boolean | null | undefined;
  homeDelivery?: boolean | null | undefined;
  liquorService?: boolean | null | undefined;
  locationTypes?: Array<LocationType> | null | undefined;
  openNow?: boolean | null | undefined;
  query?: string | null | undefined;
  selfScan?: boolean | null | undefined;
  wifi?: boolean | null | undefined;
};

export type SuggestionKind =
  | 'CITY'
  | 'STORE';

export type StoreOpeningStatusFieldsFragment = { isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt: string | null, closesAtInstant: string | null, nextOpening: { relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null };

export type WeeklyOpeningHoursFieldsFragment = { monday: { opensAt: string, closesAt: string } | null, tuesday: { opensAt: string, closesAt: string } | null, wednesday: { opensAt: string, closesAt: string } | null, thursday: { opensAt: string, closesAt: string } | null, friday: { opensAt: string, closesAt: string } | null, saturday: { opensAt: string, closesAt: string } | null, sunday: { opensAt: string, closesAt: string } | null };

export type StoreSummaryFieldsFragment = { storeId: string, complexNumber: number, name: string, websiteUrl: string | null, address: { street: string, houseNumber: string | null, postalCode: string, formattedPostalCode: string, city: string, displayCity: string, state: string | null, countryCode: string, formattedStreet: string, formattedAddress: string }, coordinates: { latitude: number, longitude: number, wasNormalized: boolean } | null, facilities: { locationType: LocationType, parking: ParkingType, pickUpType: PickUpType, selfScan: boolean, selfCheckout: boolean, wifi: boolean, flowers: boolean, liquorService: boolean, pharmacy: boolean, postOffice: boolean, photoService: boolean, dryCleaning: boolean, kitchen: boolean, cookingStudio: boolean }, commerce: { inStore: { available: boolean }, homeDelivery: { available: boolean }, collection: { available: boolean } }, openingHours: { monday: { opensAt: string, closesAt: string } | null, tuesday: { opensAt: string, closesAt: string } | null, wednesday: { opensAt: string, closesAt: string } | null, thursday: { opensAt: string, closesAt: string } | null, friday: { opensAt: string, closesAt: string } | null, saturday: { opensAt: string, closesAt: string } | null, sunday: { opensAt: string, closesAt: string } | null }, openingStatus: { isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt: string | null, closesAtInstant: string | null, nextOpening: { relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null } };

export type GetStoresQueryVariables = Exact<{
  filter?: StoreFilterInput | null | undefined;
  page?: number | null | undefined;
  pageSize?: number | null | undefined;
  at?: string | null | undefined;
}>;


export type GetStoresQuery = { stores: { asOf: string, scheduleVersion: string, totalCount: number, page: number, pageSize: number, totalPages: number, hasNextPage: boolean, hasPreviousPage: boolean, items: Array<{ storeId: string, complexNumber: number, name: string, websiteUrl: string | null, address: { street: string, houseNumber: string | null, postalCode: string, formattedPostalCode: string, city: string, displayCity: string, state: string | null, countryCode: string, formattedStreet: string, formattedAddress: string }, coordinates: { latitude: number, longitude: number, wasNormalized: boolean } | null, facilities: { locationType: LocationType, parking: ParkingType, pickUpType: PickUpType, selfScan: boolean, selfCheckout: boolean, wifi: boolean, flowers: boolean, liquorService: boolean, pharmacy: boolean, postOffice: boolean, photoService: boolean, dryCleaning: boolean, kitchen: boolean, cookingStudio: boolean }, commerce: { inStore: { available: boolean }, homeDelivery: { available: boolean }, collection: { available: boolean } }, openingHours: { monday: { opensAt: string, closesAt: string } | null, tuesday: { opensAt: string, closesAt: string } | null, wednesday: { opensAt: string, closesAt: string } | null, thursday: { opensAt: string, closesAt: string } | null, friday: { opensAt: string, closesAt: string } | null, saturday: { opensAt: string, closesAt: string } | null, sunday: { opensAt: string, closesAt: string } | null }, openingStatus: { isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt: string | null, closesAtInstant: string | null, nextOpening: { relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null } }> } };

export type GetStoreFilterFacetsQueryVariables = Exact<{
  at?: string | null | undefined;
}>;


export type GetStoreFilterFacetsQuery = { storeFilterFacets: { asOf: string, scheduleVersion: string, totalStores: number, openNowCount: number, locationTypes: Array<{ locationType: LocationType, count: number }> } };

export type GetStoreByIdQueryVariables = Exact<{
  storeId: string | number;
  at?: string | null | undefined;
}>;


export type GetStoreByIdQuery = { store: { storeId: string, complexNumber: number, name: string, websiteUrl: string | null, address: { street: string, houseNumber: string | null, postalCode: string, formattedPostalCode: string, city: string, displayCity: string, state: string | null, countryCode: string, formattedStreet: string, formattedAddress: string }, coordinates: { latitude: number, longitude: number, wasNormalized: boolean } | null, facilities: { locationType: LocationType, parking: ParkingType, pickUpType: PickUpType, selfScan: boolean, selfCheckout: boolean, wifi: boolean, flowers: boolean, liquorService: boolean, pharmacy: boolean, postOffice: boolean, photoService: boolean, dryCleaning: boolean, kitchen: boolean, cookingStudio: boolean }, commerce: { inStore: { available: boolean }, homeDelivery: { available: boolean }, collection: { available: boolean } }, openingHours: { monday: { opensAt: string, closesAt: string } | null, tuesday: { opensAt: string, closesAt: string } | null, wednesday: { opensAt: string, closesAt: string } | null, thursday: { opensAt: string, closesAt: string } | null, friday: { opensAt: string, closesAt: string } | null, saturday: { opensAt: string, closesAt: string } | null, sunday: { opensAt: string, closesAt: string } | null }, openingStatus: { isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt: string | null, closesAtInstant: string | null, nextOpening: { relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null } } | null };

export type GetStoreSuggestionsQueryVariables = Exact<{
  query: string;
  limit?: number | null | undefined;
}>;


export type GetStoreSuggestionsQuery = { storeSuggestions: Array<{ id: string, kind: SuggestionKind, label: string, secondaryLabel: string | null, storeId: string | null, city: string | null, matchCount: number | null }> };

export type GetStoreMapPinsQueryVariables = Exact<{
  filter?: StoreFilterInput | null | undefined;
  at?: string | null | undefined;
}>;


export type GetStoreMapPinsQuery = { storeMapPins: Array<{ storeId: string, name: string, displayCity: string, formattedAddress: string, locationType: LocationType, latitude: number, longitude: number, isOpen: boolean, hasOpeningHours: boolean, closesAt: string | null, closesAtInstant: string | null, nextOpening: { relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null }> };

export type GetStoreOpeningIndexQueryVariables = Exact<{ [key: string]: never; }>;


export type GetStoreOpeningIndexQuery = { storeOpeningIndex: { scheduleVersion: string, serverTime: string, entries: Array<{ storeId: string, openingHours: { monday: { opensAt: string, closesAt: string } | null, tuesday: { opensAt: string, closesAt: string } | null, wednesday: { opensAt: string, closesAt: string } | null, thursday: { opensAt: string, closesAt: string } | null, friday: { opensAt: string, closesAt: string } | null, saturday: { opensAt: string, closesAt: string } | null, sunday: { opensAt: string, closesAt: string } | null } }> } };

export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<DocumentTypeDecoration<TResult, TVariables>['__apiType']>;
  private value: string;
  public __meta__?: Record<string, any> | undefined;

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value);
    this.value = value;
    this.__meta__ = __meta__;
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value;
  }
}
export const WeeklyOpeningHoursFieldsFragmentDoc = new TypedDocumentString(`
    fragment WeeklyOpeningHoursFields on WeeklyOpeningHours {
  monday {
    opensAt
    closesAt
  }
  tuesday {
    opensAt
    closesAt
  }
  wednesday {
    opensAt
    closesAt
  }
  thursday {
    opensAt
    closesAt
  }
  friday {
    opensAt
    closesAt
  }
  saturday {
    opensAt
    closesAt
  }
  sunday {
    opensAt
    closesAt
  }
}
    `, {"fragmentName":"WeeklyOpeningHoursFields"}) as unknown as TypedDocumentString<WeeklyOpeningHoursFieldsFragment, unknown>;
export const StoreOpeningStatusFieldsFragmentDoc = new TypedDocumentString(`
    fragment StoreOpeningStatusFields on OpeningStatus {
  isOpen
  hasOpeningHours
  todayDay
  closesAt
  closesAtInstant
  nextOpening {
    relation
    dayOfWeek
    opensAt
    daysAhead
    instant
  }
}
    `, {"fragmentName":"StoreOpeningStatusFields"}) as unknown as TypedDocumentString<StoreOpeningStatusFieldsFragment, unknown>;
export const StoreSummaryFieldsFragmentDoc = new TypedDocumentString(`
    fragment StoreSummaryFields on Store {
  storeId
  complexNumber
  name
  websiteUrl
  address {
    street
    houseNumber
    postalCode
    formattedPostalCode
    city
    displayCity
    state
    countryCode
    formattedStreet
    formattedAddress
  }
  coordinates {
    latitude
    longitude
    wasNormalized
  }
  facilities {
    locationType
    parking
    pickUpType
    selfScan
    selfCheckout
    wifi
    flowers
    liquorService
    pharmacy
    postOffice
    photoService
    dryCleaning
    kitchen
    cookingStudio
  }
  commerce {
    inStore {
      available
    }
    homeDelivery {
      available
    }
    collection {
      available
    }
  }
  openingHours {
    ...WeeklyOpeningHoursFields
  }
  openingStatus {
    ...StoreOpeningStatusFields
  }
}
    fragment StoreOpeningStatusFields on OpeningStatus {
  isOpen
  hasOpeningHours
  todayDay
  closesAt
  closesAtInstant
  nextOpening {
    relation
    dayOfWeek
    opensAt
    daysAhead
    instant
  }
}
fragment WeeklyOpeningHoursFields on WeeklyOpeningHours {
  monday {
    opensAt
    closesAt
  }
  tuesday {
    opensAt
    closesAt
  }
  wednesday {
    opensAt
    closesAt
  }
  thursday {
    opensAt
    closesAt
  }
  friday {
    opensAt
    closesAt
  }
  saturday {
    opensAt
    closesAt
  }
  sunday {
    opensAt
    closesAt
  }
}`, {"fragmentName":"StoreSummaryFields"}) as unknown as TypedDocumentString<StoreSummaryFieldsFragment, unknown>;
export const GetStoresDocument = new TypedDocumentString(`
    query GetStores($filter: StoreFilterInput, $page: Int, $pageSize: Int, $at: String) {
  stores(filter: $filter, page: $page, pageSize: $pageSize, at: $at) {
    asOf
    scheduleVersion
    totalCount
    page
    pageSize
    totalPages
    hasNextPage
    hasPreviousPage
    items {
      ...StoreSummaryFields
    }
  }
}
    fragment StoreOpeningStatusFields on OpeningStatus {
  isOpen
  hasOpeningHours
  todayDay
  closesAt
  closesAtInstant
  nextOpening {
    relation
    dayOfWeek
    opensAt
    daysAhead
    instant
  }
}
fragment WeeklyOpeningHoursFields on WeeklyOpeningHours {
  monday {
    opensAt
    closesAt
  }
  tuesday {
    opensAt
    closesAt
  }
  wednesday {
    opensAt
    closesAt
  }
  thursday {
    opensAt
    closesAt
  }
  friday {
    opensAt
    closesAt
  }
  saturday {
    opensAt
    closesAt
  }
  sunday {
    opensAt
    closesAt
  }
}
fragment StoreSummaryFields on Store {
  storeId
  complexNumber
  name
  websiteUrl
  address {
    street
    houseNumber
    postalCode
    formattedPostalCode
    city
    displayCity
    state
    countryCode
    formattedStreet
    formattedAddress
  }
  coordinates {
    latitude
    longitude
    wasNormalized
  }
  facilities {
    locationType
    parking
    pickUpType
    selfScan
    selfCheckout
    wifi
    flowers
    liquorService
    pharmacy
    postOffice
    photoService
    dryCleaning
    kitchen
    cookingStudio
  }
  commerce {
    inStore {
      available
    }
    homeDelivery {
      available
    }
    collection {
      available
    }
  }
  openingHours {
    ...WeeklyOpeningHoursFields
  }
  openingStatus {
    ...StoreOpeningStatusFields
  }
}`) as unknown as TypedDocumentString<GetStoresQuery, GetStoresQueryVariables>;
export const GetStoreFilterFacetsDocument = new TypedDocumentString(`
    query GetStoreFilterFacets($at: String) {
  storeFilterFacets(at: $at) {
    asOf
    scheduleVersion
    totalStores
    openNowCount
    locationTypes {
      locationType
      count
    }
  }
}
    `) as unknown as TypedDocumentString<GetStoreFilterFacetsQuery, GetStoreFilterFacetsQueryVariables>;
export const GetStoreByIdDocument = new TypedDocumentString(`
    query GetStoreById($storeId: ID!, $at: String) {
  store(storeId: $storeId, at: $at) {
    ...StoreSummaryFields
  }
}
    fragment StoreOpeningStatusFields on OpeningStatus {
  isOpen
  hasOpeningHours
  todayDay
  closesAt
  closesAtInstant
  nextOpening {
    relation
    dayOfWeek
    opensAt
    daysAhead
    instant
  }
}
fragment WeeklyOpeningHoursFields on WeeklyOpeningHours {
  monday {
    opensAt
    closesAt
  }
  tuesday {
    opensAt
    closesAt
  }
  wednesday {
    opensAt
    closesAt
  }
  thursday {
    opensAt
    closesAt
  }
  friday {
    opensAt
    closesAt
  }
  saturday {
    opensAt
    closesAt
  }
  sunday {
    opensAt
    closesAt
  }
}
fragment StoreSummaryFields on Store {
  storeId
  complexNumber
  name
  websiteUrl
  address {
    street
    houseNumber
    postalCode
    formattedPostalCode
    city
    displayCity
    state
    countryCode
    formattedStreet
    formattedAddress
  }
  coordinates {
    latitude
    longitude
    wasNormalized
  }
  facilities {
    locationType
    parking
    pickUpType
    selfScan
    selfCheckout
    wifi
    flowers
    liquorService
    pharmacy
    postOffice
    photoService
    dryCleaning
    kitchen
    cookingStudio
  }
  commerce {
    inStore {
      available
    }
    homeDelivery {
      available
    }
    collection {
      available
    }
  }
  openingHours {
    ...WeeklyOpeningHoursFields
  }
  openingStatus {
    ...StoreOpeningStatusFields
  }
}`) as unknown as TypedDocumentString<GetStoreByIdQuery, GetStoreByIdQueryVariables>;
export const GetStoreSuggestionsDocument = new TypedDocumentString(`
    query GetStoreSuggestions($query: String!, $limit: Int) {
  storeSuggestions(query: $query, limit: $limit) {
    id
    kind
    label
    secondaryLabel
    storeId
    city
    matchCount
  }
}
    `) as unknown as TypedDocumentString<GetStoreSuggestionsQuery, GetStoreSuggestionsQueryVariables>;
export const GetStoreMapPinsDocument = new TypedDocumentString(`
    query GetStoreMapPins($filter: StoreFilterInput, $at: String) {
  storeMapPins(filter: $filter, at: $at) {
    storeId
    name
    displayCity
    formattedAddress
    locationType
    latitude
    longitude
    isOpen
    hasOpeningHours
    closesAt
    closesAtInstant
    nextOpening {
      relation
      dayOfWeek
      opensAt
      daysAhead
      instant
    }
  }
}
    `) as unknown as TypedDocumentString<GetStoreMapPinsQuery, GetStoreMapPinsQueryVariables>;
export const GetStoreOpeningIndexDocument = new TypedDocumentString(`
    query GetStoreOpeningIndex {
  storeOpeningIndex {
    scheduleVersion
    serverTime
    entries {
      storeId
      openingHours {
        ...WeeklyOpeningHoursFields
      }
    }
  }
}
    fragment WeeklyOpeningHoursFields on WeeklyOpeningHours {
  monday {
    opensAt
    closesAt
  }
  tuesday {
    opensAt
    closesAt
  }
  wednesday {
    opensAt
    closesAt
  }
  thursday {
    opensAt
    closesAt
  }
  friday {
    opensAt
    closesAt
  }
  saturday {
    opensAt
    closesAt
  }
  sunday {
    opensAt
    closesAt
  }
}`) as unknown as TypedDocumentString<GetStoreOpeningIndexQuery, GetStoreOpeningIndexQueryVariables>;