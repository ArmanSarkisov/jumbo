/* eslint-disable */
import type { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type CommerceAvailability = {
  __typename?: 'CommerceAvailability';
  endsOn?: Maybe<Scalars['String']['output']>;
  startsOn?: Maybe<Scalars['String']['output']>;
};

export type CommerceChannel = {
  __typename?: 'CommerceChannel';
  availability: CommerceAvailability;
  available: Scalars['Boolean']['output'];
};

export type DayOfWeek =
  | 'FRIDAY'
  | 'MONDAY'
  | 'SATURDAY'
  | 'SUNDAY'
  | 'THURSDAY'
  | 'TUESDAY'
  | 'WEDNESDAY';

export type DayOpeningHours = {
  __typename?: 'DayOpeningHours';
  closesAt: Scalars['String']['output'];
  opensAt: Scalars['String']['output'];
};

export type GeoCoordinates = {
  __typename?: 'GeoCoordinates';
  latitude: Scalars['Float']['output'];
  longitude: Scalars['Float']['output'];
  wasNormalized: Scalars['Boolean']['output'];
};

export type LocationType =
  | 'HUB'
  | 'PICK_UP_POINT'
  | 'SPK'
  | 'SUPERMARKET'
  | 'SUPERMARKET_PICK_UP_POINT'
  | 'VIRTUAL';

export type LocationTypeCount = {
  __typename?: 'LocationTypeCount';
  count: Scalars['Int']['output'];
  locationType: LocationType;
};

export type NextOpening = {
  __typename?: 'NextOpening';
  dayOfWeek: DayOfWeek;
  daysAhead: Scalars['Int']['output'];
  instant: Scalars['String']['output'];
  opensAt: Scalars['String']['output'];
  relation: OpeningRelation;
};

export type OpeningRelation =
  | 'TODAY'
  | 'TOMORROW'
  | 'UPCOMING_DAY';

export type OpeningStatus = {
  __typename?: 'OpeningStatus';
  closesAt?: Maybe<Scalars['String']['output']>;
  closesAtInstant?: Maybe<Scalars['String']['output']>;
  hasOpeningHours: Scalars['Boolean']['output'];
  isOpen: Scalars['Boolean']['output'];
  nextOpening?: Maybe<NextOpening>;
  todayDay: DayOfWeek;
};

export type ParkingType =
  | 'FREE'
  | 'NO_INFO'
  | 'PAID'
  | 'ZONE';

export type PickUpType =
  | 'INSIDE'
  | 'NONE'
  | 'OUTSIDE';

export type Query = {
  __typename?: 'Query';
  /** Returns the current authoritative server UTC timestamp (ISO-8601) for clock skew estimation. */
  serverTime: Scalars['String']['output'];
  /** Returns a single store by its unique storeId. */
  store?: Maybe<Store>;
  /** Returns global store counts for filter facets. */
  storeFilterFacets: StoreFilterFacets;
  /** Returns lightweight map coordinates for all matching stores with valid coordinates. */
  storeMapPins: Array<StoreMapPin>;
  /**
   * Returns a compact, versioned index of weekly opening hours for all stores
   * so clients can compute exact live status and global open counts locally.
   */
  storeOpeningIndex: StoreOpeningIndex;
  /** Returns lightweight ranked city and store autocomplete suggestions. */
  storeSuggestions: Array<SearchSuggestion>;
  /**
   * Returns a paginated, filtered overview of Jumbo stores.
   * Optional ISO timestamp `at` overrides the evaluation clock (useful for testing).
   */
  stores: StoreConnection;
};


export type QueryStoreArgs = {
  at?: InputMaybe<Scalars['String']['input']>;
  storeId: Scalars['ID']['input'];
};


export type QueryStoreFilterFacetsArgs = {
  at?: InputMaybe<Scalars['String']['input']>;
};


export type QueryStoreMapPinsArgs = {
  at?: InputMaybe<Scalars['String']['input']>;
  filter?: InputMaybe<StoreFilterInput>;
};


export type QueryStoreSuggestionsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  query: Scalars['String']['input'];
};


export type QueryStoresArgs = {
  at?: InputMaybe<Scalars['String']['input']>;
  filter?: InputMaybe<StoreFilterInput>;
  page?: InputMaybe<Scalars['Int']['input']>;
  pageSize?: InputMaybe<Scalars['Int']['input']>;
};

export type SearchSuggestion = {
  __typename?: 'SearchSuggestion';
  city?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  kind: SuggestionKind;
  label: Scalars['String']['output'];
  matchCount?: Maybe<Scalars['Int']['output']>;
  secondaryLabel?: Maybe<Scalars['String']['output']>;
  storeId?: Maybe<Scalars['ID']['output']>;
};

export type Store = {
  __typename?: 'Store';
  address: StoreAddress;
  commerce: StoreCommerce;
  complexNumber: Scalars['Int']['output'];
  coordinates?: Maybe<GeoCoordinates>;
  facilities: StoreFacilities;
  name: Scalars['String']['output'];
  openingHours: WeeklyOpeningHours;
  openingStatus: OpeningStatus;
  storeId: Scalars['ID']['output'];
  websiteUrl?: Maybe<Scalars['String']['output']>;
};

export type StoreAddress = {
  __typename?: 'StoreAddress';
  city: Scalars['String']['output'];
  countryCode: Scalars['String']['output'];
  displayCity: Scalars['String']['output'];
  formattedAddress: Scalars['String']['output'];
  formattedPostalCode: Scalars['String']['output'];
  formattedStreet: Scalars['String']['output'];
  houseNumber?: Maybe<Scalars['String']['output']>;
  postalCode: Scalars['String']['output'];
  state?: Maybe<Scalars['String']['output']>;
  street: Scalars['String']['output'];
};

export type StoreCommerce = {
  __typename?: 'StoreCommerce';
  collection: CommerceChannel;
  homeDelivery: CommerceChannel;
  inStore: CommerceChannel;
};

export type StoreConnection = {
  __typename?: 'StoreConnection';
  asOf: Scalars['String']['output'];
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  items: Array<Store>;
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  scheduleVersion: Scalars['String']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type StoreFacilities = {
  __typename?: 'StoreFacilities';
  cookingStudio: Scalars['Boolean']['output'];
  dryCleaning: Scalars['Boolean']['output'];
  flowers: Scalars['Boolean']['output'];
  kitchen: Scalars['Boolean']['output'];
  liquorService: Scalars['Boolean']['output'];
  locationType: LocationType;
  parking: ParkingType;
  pharmacy: Scalars['Boolean']['output'];
  photoService: Scalars['Boolean']['output'];
  pickUpType: PickUpType;
  postOffice: Scalars['Boolean']['output'];
  selfCheckout: Scalars['Boolean']['output'];
  selfScan: Scalars['Boolean']['output'];
  wifi: Scalars['Boolean']['output'];
};

export type StoreFilterFacets = {
  __typename?: 'StoreFilterFacets';
  asOf: Scalars['String']['output'];
  locationTypes: Array<LocationTypeCount>;
  openNowCount: Scalars['Int']['output'];
  scheduleVersion: Scalars['String']['output'];
  totalStores: Scalars['Int']['output'];
};

export type StoreFilterInput = {
  city?: InputMaybe<Scalars['String']['input']>;
  collection?: InputMaybe<Scalars['Boolean']['input']>;
  flowers?: InputMaybe<Scalars['Boolean']['input']>;
  freeParking?: InputMaybe<Scalars['Boolean']['input']>;
  homeDelivery?: InputMaybe<Scalars['Boolean']['input']>;
  liquorService?: InputMaybe<Scalars['Boolean']['input']>;
  locationTypes?: InputMaybe<Array<LocationType>>;
  openNow?: InputMaybe<Scalars['Boolean']['input']>;
  query?: InputMaybe<Scalars['String']['input']>;
  selfScan?: InputMaybe<Scalars['Boolean']['input']>;
  wifi?: InputMaybe<Scalars['Boolean']['input']>;
};

export type StoreMapPin = {
  __typename?: 'StoreMapPin';
  closesAt?: Maybe<Scalars['String']['output']>;
  closesAtInstant?: Maybe<Scalars['String']['output']>;
  displayCity: Scalars['String']['output'];
  formattedAddress: Scalars['String']['output'];
  hasOpeningHours: Scalars['Boolean']['output'];
  isOpen: Scalars['Boolean']['output'];
  latitude: Scalars['Float']['output'];
  locationType: LocationType;
  longitude: Scalars['Float']['output'];
  name: Scalars['String']['output'];
  nextOpening?: Maybe<NextOpening>;
  storeId: Scalars['ID']['output'];
};

export type StoreOpeningIndex = {
  __typename?: 'StoreOpeningIndex';
  entries: Array<StoreOpeningIndexEntry>;
  scheduleVersion: Scalars['String']['output'];
  serverTime: Scalars['String']['output'];
};

export type StoreOpeningIndexEntry = {
  __typename?: 'StoreOpeningIndexEntry';
  openingHours: WeeklyOpeningHours;
  storeId: Scalars['ID']['output'];
};

export type SuggestionKind =
  | 'CITY'
  | 'STORE';

export type WeeklyOpeningHours = {
  __typename?: 'WeeklyOpeningHours';
  friday?: Maybe<DayOpeningHours>;
  monday?: Maybe<DayOpeningHours>;
  saturday?: Maybe<DayOpeningHours>;
  sunday?: Maybe<DayOpeningHours>;
  thursday?: Maybe<DayOpeningHours>;
  tuesday?: Maybe<DayOpeningHours>;
  wednesday?: Maybe<DayOpeningHours>;
};

export type StoreOpeningStatusFieldsFragment = { __typename?: 'OpeningStatus', isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt?: string | null, closesAtInstant?: string | null, nextOpening?: { __typename?: 'NextOpening', relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null };

export type WeeklyOpeningHoursFieldsFragment = { __typename?: 'WeeklyOpeningHours', monday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, tuesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, wednesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, thursday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, friday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, saturday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, sunday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null };

export type StoreSummaryFieldsFragment = { __typename?: 'Store', storeId: string, complexNumber: number, name: string, websiteUrl?: string | null, address: { __typename?: 'StoreAddress', street: string, houseNumber?: string | null, postalCode: string, formattedPostalCode: string, city: string, displayCity: string, state?: string | null, countryCode: string, formattedStreet: string, formattedAddress: string }, coordinates?: { __typename?: 'GeoCoordinates', latitude: number, longitude: number, wasNormalized: boolean } | null, facilities: { __typename?: 'StoreFacilities', locationType: LocationType, parking: ParkingType, pickUpType: PickUpType, selfScan: boolean, selfCheckout: boolean, wifi: boolean, flowers: boolean, liquorService: boolean, pharmacy: boolean, postOffice: boolean, photoService: boolean, dryCleaning: boolean, kitchen: boolean, cookingStudio: boolean }, commerce: { __typename?: 'StoreCommerce', inStore: { __typename?: 'CommerceChannel', available: boolean }, homeDelivery: { __typename?: 'CommerceChannel', available: boolean }, collection: { __typename?: 'CommerceChannel', available: boolean } }, openingHours: { __typename?: 'WeeklyOpeningHours', monday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, tuesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, wednesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, thursday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, friday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, saturday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, sunday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null }, openingStatus: { __typename?: 'OpeningStatus', isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt?: string | null, closesAtInstant?: string | null, nextOpening?: { __typename?: 'NextOpening', relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null } };

export type GetStoresQueryVariables = Exact<{
  filter?: InputMaybe<StoreFilterInput>;
  page?: InputMaybe<Scalars['Int']['input']>;
  pageSize?: InputMaybe<Scalars['Int']['input']>;
  at?: InputMaybe<Scalars['String']['input']>;
}>;


export type GetStoresQuery = { __typename?: 'Query', stores: { __typename?: 'StoreConnection', asOf: string, scheduleVersion: string, totalCount: number, page: number, pageSize: number, totalPages: number, hasNextPage: boolean, hasPreviousPage: boolean, items: Array<{ __typename?: 'Store', storeId: string, complexNumber: number, name: string, websiteUrl?: string | null, address: { __typename?: 'StoreAddress', street: string, houseNumber?: string | null, postalCode: string, formattedPostalCode: string, city: string, displayCity: string, state?: string | null, countryCode: string, formattedStreet: string, formattedAddress: string }, coordinates?: { __typename?: 'GeoCoordinates', latitude: number, longitude: number, wasNormalized: boolean } | null, facilities: { __typename?: 'StoreFacilities', locationType: LocationType, parking: ParkingType, pickUpType: PickUpType, selfScan: boolean, selfCheckout: boolean, wifi: boolean, flowers: boolean, liquorService: boolean, pharmacy: boolean, postOffice: boolean, photoService: boolean, dryCleaning: boolean, kitchen: boolean, cookingStudio: boolean }, commerce: { __typename?: 'StoreCommerce', inStore: { __typename?: 'CommerceChannel', available: boolean }, homeDelivery: { __typename?: 'CommerceChannel', available: boolean }, collection: { __typename?: 'CommerceChannel', available: boolean } }, openingHours: { __typename?: 'WeeklyOpeningHours', monday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, tuesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, wednesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, thursday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, friday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, saturday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, sunday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null }, openingStatus: { __typename?: 'OpeningStatus', isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt?: string | null, closesAtInstant?: string | null, nextOpening?: { __typename?: 'NextOpening', relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null } }> } };

export type GetStoreFilterFacetsQueryVariables = Exact<{
  at?: InputMaybe<Scalars['String']['input']>;
}>;


export type GetStoreFilterFacetsQuery = { __typename?: 'Query', storeFilterFacets: { __typename?: 'StoreFilterFacets', asOf: string, scheduleVersion: string, totalStores: number, openNowCount: number, locationTypes: Array<{ __typename?: 'LocationTypeCount', locationType: LocationType, count: number }> } };

export type GetStoreByIdQueryVariables = Exact<{
  storeId: Scalars['ID']['input'];
  at?: InputMaybe<Scalars['String']['input']>;
}>;


export type GetStoreByIdQuery = { __typename?: 'Query', store?: { __typename?: 'Store', storeId: string, complexNumber: number, name: string, websiteUrl?: string | null, address: { __typename?: 'StoreAddress', street: string, houseNumber?: string | null, postalCode: string, formattedPostalCode: string, city: string, displayCity: string, state?: string | null, countryCode: string, formattedStreet: string, formattedAddress: string }, coordinates?: { __typename?: 'GeoCoordinates', latitude: number, longitude: number, wasNormalized: boolean } | null, facilities: { __typename?: 'StoreFacilities', locationType: LocationType, parking: ParkingType, pickUpType: PickUpType, selfScan: boolean, selfCheckout: boolean, wifi: boolean, flowers: boolean, liquorService: boolean, pharmacy: boolean, postOffice: boolean, photoService: boolean, dryCleaning: boolean, kitchen: boolean, cookingStudio: boolean }, commerce: { __typename?: 'StoreCommerce', inStore: { __typename?: 'CommerceChannel', available: boolean }, homeDelivery: { __typename?: 'CommerceChannel', available: boolean }, collection: { __typename?: 'CommerceChannel', available: boolean } }, openingHours: { __typename?: 'WeeklyOpeningHours', monday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, tuesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, wednesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, thursday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, friday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, saturday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, sunday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null }, openingStatus: { __typename?: 'OpeningStatus', isOpen: boolean, hasOpeningHours: boolean, todayDay: DayOfWeek, closesAt?: string | null, closesAtInstant?: string | null, nextOpening?: { __typename?: 'NextOpening', relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null } } | null };

export type GetStoreSuggestionsQueryVariables = Exact<{
  query: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type GetStoreSuggestionsQuery = { __typename?: 'Query', storeSuggestions: Array<{ __typename?: 'SearchSuggestion', id: string, kind: SuggestionKind, label: string, secondaryLabel?: string | null, storeId?: string | null, city?: string | null, matchCount?: number | null }> };

export type GetStoreMapPinsQueryVariables = Exact<{
  filter?: InputMaybe<StoreFilterInput>;
  at?: InputMaybe<Scalars['String']['input']>;
}>;


export type GetStoreMapPinsQuery = { __typename?: 'Query', storeMapPins: Array<{ __typename?: 'StoreMapPin', storeId: string, name: string, displayCity: string, formattedAddress: string, locationType: LocationType, latitude: number, longitude: number, isOpen: boolean, hasOpeningHours: boolean, closesAt?: string | null, closesAtInstant?: string | null, nextOpening?: { __typename?: 'NextOpening', relation: OpeningRelation, dayOfWeek: DayOfWeek, opensAt: string, daysAhead: number, instant: string } | null }> };

export type GetStoreOpeningIndexQueryVariables = Exact<{ [key: string]: never; }>;


export type GetStoreOpeningIndexQuery = { __typename?: 'Query', storeOpeningIndex: { __typename?: 'StoreOpeningIndex', scheduleVersion: string, serverTime: string, entries: Array<{ __typename?: 'StoreOpeningIndexEntry', storeId: string, openingHours: { __typename?: 'WeeklyOpeningHours', monday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, tuesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, wednesday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, thursday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, friday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, saturday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null, sunday?: { __typename?: 'DayOpeningHours', opensAt: string, closesAt: string } | null } }> } };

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