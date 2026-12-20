import type { GraphQLResolveInfo } from 'graphql';
import type { GraphqlContext } from '../context.js';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type RequireFields<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  _FieldSet: { input: string; output: string; }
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

export type WithIndex<TObject> = TObject & Record<string, any>;
export type ResolversObject<TObject> = WithIndex<TObject>;

export type ResolverTypeWrapper<T> = Promise<T> | T;

export type ReferenceResolver<TResult, TReference, TContext> = (
      reference: TReference,
      context: TContext,
      info: GraphQLResolveInfo
    ) => Promise<TResult> | TResult;

      type ScalarCheck<T, S> = S extends true ? T : NullableCheck<T, S>;
      type NullableCheck<T, S> = Maybe<T> extends T ? Maybe<ListCheck<NonNullable<T>, S>> : ListCheck<T, S>;
      type ListCheck<T, S> = T extends (infer U)[] ? NullableCheck<U, S>[] : GraphQLRecursivePick<T, S>;
      export type GraphQLRecursivePick<T, S> = { [K in keyof T & keyof S]: ScalarCheck<T[K], S[K]> };
    

export type ResolverWithResolve<TResult, TParent, TContext, TArgs> = {
  resolve: ResolverFn<TResult, TParent, TContext, TArgs>;
};
export type Resolver<TResult, TParent = {}, TContext = {}, TArgs = {}> = ResolverFn<TResult, TParent, TContext, TArgs> | ResolverWithResolve<TResult, TParent, TContext, TArgs>;

export type ResolverFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => Promise<TResult> | TResult;

export type SubscriptionSubscribeFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => AsyncIterable<TResult> | Promise<AsyncIterable<TResult>>;

export type SubscriptionResolveFn<TResult, TParent, TContext, TArgs> = (
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;

export interface SubscriptionSubscriberObject<TResult, TKey extends string, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<{ [key in TKey]: TResult }, TParent, TContext, TArgs>;
  resolve?: SubscriptionResolveFn<TResult, { [key in TKey]: TResult }, TContext, TArgs>;
}

export interface SubscriptionResolverObject<TResult, TParent, TContext, TArgs> {
  subscribe: SubscriptionSubscribeFn<any, TParent, TContext, TArgs>;
  resolve: SubscriptionResolveFn<TResult, any, TContext, TArgs>;
}

export type SubscriptionObject<TResult, TKey extends string, TParent, TContext, TArgs> =
  | SubscriptionSubscriberObject<TResult, TKey, TParent, TContext, TArgs>
  | SubscriptionResolverObject<TResult, TParent, TContext, TArgs>;

export type SubscriptionResolver<TResult, TKey extends string, TParent = {}, TContext = {}, TArgs = {}> =
  | ((...args: any[]) => SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>)
  | SubscriptionObject<TResult, TKey, TParent, TContext, TArgs>;

export type TypeResolveFn<TTypes, TParent = {}, TContext = {}> = (
  parent: TParent,
  context: TContext,
  info: GraphQLResolveInfo
) => Maybe<TTypes> | Promise<Maybe<TTypes>>;

export type IsTypeOfResolverFn<T = {}, TContext = {}> = (obj: T, context: TContext, info: GraphQLResolveInfo) => boolean | Promise<boolean>;

export type NextResolverFn<T> = () => Promise<T>;

export type DirectiveResolverFn<TResult = {}, TParent = {}, TContext = {}, TArgs = {}> = (
  next: NextResolverFn<TResult>,
  parent: TParent,
  args: TArgs,
  context: TContext,
  info: GraphQLResolveInfo
) => TResult | Promise<TResult>;



/** Mapping between all available schema types and the resolvers types */
export type ResolversTypes = ResolversObject<{
  CommerceAvailability: ResolverTypeWrapper<CommerceAvailability>;
  String: ResolverTypeWrapper<Scalars['String']['output']>;
  CommerceChannel: ResolverTypeWrapper<CommerceChannel>;
  Boolean: ResolverTypeWrapper<Scalars['Boolean']['output']>;
  DayOfWeek: DayOfWeek;
  DayOpeningHours: ResolverTypeWrapper<DayOpeningHours>;
  GeoCoordinates: ResolverTypeWrapper<GeoCoordinates>;
  Float: ResolverTypeWrapper<Scalars['Float']['output']>;
  LocationType: LocationType;
  LocationTypeCount: ResolverTypeWrapper<LocationTypeCount>;
  Int: ResolverTypeWrapper<Scalars['Int']['output']>;
  NextOpening: ResolverTypeWrapper<NextOpening>;
  OpeningRelation: OpeningRelation;
  OpeningStatus: ResolverTypeWrapper<OpeningStatus>;
  ParkingType: ParkingType;
  PickUpType: PickUpType;
  Query: ResolverTypeWrapper<{}>;
  ID: ResolverTypeWrapper<Scalars['ID']['output']>;
  SearchSuggestion: ResolverTypeWrapper<SearchSuggestion>;
  Store: ResolverTypeWrapper<Store>;
  StoreAddress: ResolverTypeWrapper<StoreAddress>;
  StoreCommerce: ResolverTypeWrapper<StoreCommerce>;
  StoreConnection: ResolverTypeWrapper<StoreConnection>;
  StoreFacilities: ResolverTypeWrapper<StoreFacilities>;
  StoreFilterFacets: ResolverTypeWrapper<StoreFilterFacets>;
  StoreFilterInput: StoreFilterInput;
  StoreMapPin: ResolverTypeWrapper<StoreMapPin>;
  StoreOpeningIndex: ResolverTypeWrapper<StoreOpeningIndex>;
  StoreOpeningIndexEntry: ResolverTypeWrapper<StoreOpeningIndexEntry>;
  SuggestionKind: SuggestionKind;
  WeeklyOpeningHours: ResolverTypeWrapper<WeeklyOpeningHours>;
}>;

/** Mapping between all available schema types and the resolvers parents */
export type ResolversParentTypes = ResolversObject<{
  CommerceAvailability: CommerceAvailability;
  String: Scalars['String']['output'];
  CommerceChannel: CommerceChannel;
  Boolean: Scalars['Boolean']['output'];
  DayOpeningHours: DayOpeningHours;
  GeoCoordinates: GeoCoordinates;
  Float: Scalars['Float']['output'];
  LocationTypeCount: LocationTypeCount;
  Int: Scalars['Int']['output'];
  NextOpening: NextOpening;
  OpeningStatus: OpeningStatus;
  Query: {};
  ID: Scalars['ID']['output'];
  SearchSuggestion: SearchSuggestion;
  Store: Store;
  StoreAddress: StoreAddress;
  StoreCommerce: StoreCommerce;
  StoreConnection: StoreConnection;
  StoreFacilities: StoreFacilities;
  StoreFilterFacets: StoreFilterFacets;
  StoreFilterInput: StoreFilterInput;
  StoreMapPin: StoreMapPin;
  StoreOpeningIndex: StoreOpeningIndex;
  StoreOpeningIndexEntry: StoreOpeningIndexEntry;
  WeeklyOpeningHours: WeeklyOpeningHours;
}>;

export type CommerceAvailabilityResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['CommerceAvailability'] = ResolversParentTypes['CommerceAvailability']> = ResolversObject<{
  endsOn?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  startsOn?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type CommerceChannelResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['CommerceChannel'] = ResolversParentTypes['CommerceChannel']> = ResolversObject<{
  availability?: Resolver<ResolversTypes['CommerceAvailability'], ParentType, ContextType>;
  available?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type DayOpeningHoursResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['DayOpeningHours'] = ResolversParentTypes['DayOpeningHours']> = ResolversObject<{
  closesAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  opensAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type GeoCoordinatesResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['GeoCoordinates'] = ResolversParentTypes['GeoCoordinates']> = ResolversObject<{
  latitude?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  longitude?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  wasNormalized?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type LocationTypeCountResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['LocationTypeCount'] = ResolversParentTypes['LocationTypeCount']> = ResolversObject<{
  count?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  locationType?: Resolver<ResolversTypes['LocationType'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type NextOpeningResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['NextOpening'] = ResolversParentTypes['NextOpening']> = ResolversObject<{
  dayOfWeek?: Resolver<ResolversTypes['DayOfWeek'], ParentType, ContextType>;
  daysAhead?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  instant?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  opensAt?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  relation?: Resolver<ResolversTypes['OpeningRelation'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type OpeningStatusResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['OpeningStatus'] = ResolversParentTypes['OpeningStatus']> = ResolversObject<{
  closesAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  closesAtInstant?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  hasOpeningHours?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  isOpen?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  nextOpening?: Resolver<Maybe<ResolversTypes['NextOpening']>, ParentType, ContextType>;
  todayDay?: Resolver<ResolversTypes['DayOfWeek'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type QueryResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['Query'] = ResolversParentTypes['Query']> = ResolversObject<{
  serverTime?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  store?: Resolver<Maybe<ResolversTypes['Store']>, ParentType, ContextType, RequireFields<QueryStoreArgs, 'storeId'>>;
  storeFilterFacets?: Resolver<ResolversTypes['StoreFilterFacets'], ParentType, ContextType, Partial<QueryStoreFilterFacetsArgs>>;
  storeMapPins?: Resolver<Array<ResolversTypes['StoreMapPin']>, ParentType, ContextType, Partial<QueryStoreMapPinsArgs>>;
  storeOpeningIndex?: Resolver<ResolversTypes['StoreOpeningIndex'], ParentType, ContextType>;
  storeSuggestions?: Resolver<Array<ResolversTypes['SearchSuggestion']>, ParentType, ContextType, RequireFields<QueryStoreSuggestionsArgs, 'limit' | 'query'>>;
  stores?: Resolver<ResolversTypes['StoreConnection'], ParentType, ContextType, RequireFields<QueryStoresArgs, 'page' | 'pageSize'>>;
}>;

export type SearchSuggestionResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['SearchSuggestion'] = ResolversParentTypes['SearchSuggestion']> = ResolversObject<{
  city?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  id?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  kind?: Resolver<ResolversTypes['SuggestionKind'], ParentType, ContextType>;
  label?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  matchCount?: Resolver<Maybe<ResolversTypes['Int']>, ParentType, ContextType>;
  secondaryLabel?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  storeId?: Resolver<Maybe<ResolversTypes['ID']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['Store'] = ResolversParentTypes['Store']> = ResolversObject<{
  __resolveReference?: ReferenceResolver<Maybe<ResolversTypes['Store']>, { __typename: 'Store' } & GraphQLRecursivePick<ParentType, {"storeId":true}>, ContextType>;
  address?: Resolver<ResolversTypes['StoreAddress'], ParentType, ContextType>;
  commerce?: Resolver<ResolversTypes['StoreCommerce'], ParentType, ContextType>;
  complexNumber?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  coordinates?: Resolver<Maybe<ResolversTypes['GeoCoordinates']>, ParentType, ContextType>;
  facilities?: Resolver<ResolversTypes['StoreFacilities'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  openingHours?: Resolver<ResolversTypes['WeeklyOpeningHours'], ParentType, ContextType>;
  openingStatus?: Resolver<ResolversTypes['OpeningStatus'], ParentType, ContextType>;
  storeId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  websiteUrl?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreAddressResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreAddress'] = ResolversParentTypes['StoreAddress']> = ResolversObject<{
  city?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  countryCode?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  displayCity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  formattedAddress?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  formattedPostalCode?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  formattedStreet?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  houseNumber?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  postalCode?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  state?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  street?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreCommerceResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreCommerce'] = ResolversParentTypes['StoreCommerce']> = ResolversObject<{
  collection?: Resolver<ResolversTypes['CommerceChannel'], ParentType, ContextType>;
  homeDelivery?: Resolver<ResolversTypes['CommerceChannel'], ParentType, ContextType>;
  inStore?: Resolver<ResolversTypes['CommerceChannel'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreConnectionResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreConnection'] = ResolversParentTypes['StoreConnection']> = ResolversObject<{
  asOf?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  hasNextPage?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  hasPreviousPage?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  items?: Resolver<Array<ResolversTypes['Store']>, ParentType, ContextType>;
  page?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  pageSize?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  scheduleVersion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  totalCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  totalPages?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreFacilitiesResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreFacilities'] = ResolversParentTypes['StoreFacilities']> = ResolversObject<{
  cookingStudio?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  dryCleaning?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  flowers?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  kitchen?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  liquorService?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  locationType?: Resolver<ResolversTypes['LocationType'], ParentType, ContextType>;
  parking?: Resolver<ResolversTypes['ParkingType'], ParentType, ContextType>;
  pharmacy?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  photoService?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  pickUpType?: Resolver<ResolversTypes['PickUpType'], ParentType, ContextType>;
  postOffice?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  selfCheckout?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  selfScan?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  wifi?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreFilterFacetsResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreFilterFacets'] = ResolversParentTypes['StoreFilterFacets']> = ResolversObject<{
  asOf?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  locationTypes?: Resolver<Array<ResolversTypes['LocationTypeCount']>, ParentType, ContextType>;
  openNowCount?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  scheduleVersion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  totalStores?: Resolver<ResolversTypes['Int'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreMapPinResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreMapPin'] = ResolversParentTypes['StoreMapPin']> = ResolversObject<{
  closesAt?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  closesAtInstant?: Resolver<Maybe<ResolversTypes['String']>, ParentType, ContextType>;
  displayCity?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  formattedAddress?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  hasOpeningHours?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  isOpen?: Resolver<ResolversTypes['Boolean'], ParentType, ContextType>;
  latitude?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  locationType?: Resolver<ResolversTypes['LocationType'], ParentType, ContextType>;
  longitude?: Resolver<ResolversTypes['Float'], ParentType, ContextType>;
  name?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  nextOpening?: Resolver<Maybe<ResolversTypes['NextOpening']>, ParentType, ContextType>;
  storeId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreOpeningIndexResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreOpeningIndex'] = ResolversParentTypes['StoreOpeningIndex']> = ResolversObject<{
  entries?: Resolver<Array<ResolversTypes['StoreOpeningIndexEntry']>, ParentType, ContextType>;
  scheduleVersion?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  serverTime?: Resolver<ResolversTypes['String'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type StoreOpeningIndexEntryResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['StoreOpeningIndexEntry'] = ResolversParentTypes['StoreOpeningIndexEntry']> = ResolversObject<{
  openingHours?: Resolver<ResolversTypes['WeeklyOpeningHours'], ParentType, ContextType>;
  storeId?: Resolver<ResolversTypes['ID'], ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type WeeklyOpeningHoursResolvers<ContextType = GraphqlContext, ParentType extends ResolversParentTypes['WeeklyOpeningHours'] = ResolversParentTypes['WeeklyOpeningHours']> = ResolversObject<{
  friday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  monday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  saturday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  sunday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  thursday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  tuesday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  wednesday?: Resolver<Maybe<ResolversTypes['DayOpeningHours']>, ParentType, ContextType>;
  __isTypeOf?: IsTypeOfResolverFn<ParentType, ContextType>;
}>;

export type Resolvers<ContextType = GraphqlContext> = ResolversObject<{
  CommerceAvailability?: CommerceAvailabilityResolvers<ContextType>;
  CommerceChannel?: CommerceChannelResolvers<ContextType>;
  DayOpeningHours?: DayOpeningHoursResolvers<ContextType>;
  GeoCoordinates?: GeoCoordinatesResolvers<ContextType>;
  LocationTypeCount?: LocationTypeCountResolvers<ContextType>;
  NextOpening?: NextOpeningResolvers<ContextType>;
  OpeningStatus?: OpeningStatusResolvers<ContextType>;
  Query?: QueryResolvers<ContextType>;
  SearchSuggestion?: SearchSuggestionResolvers<ContextType>;
  Store?: StoreResolvers<ContextType>;
  StoreAddress?: StoreAddressResolvers<ContextType>;
  StoreCommerce?: StoreCommerceResolvers<ContextType>;
  StoreConnection?: StoreConnectionResolvers<ContextType>;
  StoreFacilities?: StoreFacilitiesResolvers<ContextType>;
  StoreFilterFacets?: StoreFilterFacetsResolvers<ContextType>;
  StoreMapPin?: StoreMapPinResolvers<ContextType>;
  StoreOpeningIndex?: StoreOpeningIndexResolvers<ContextType>;
  StoreOpeningIndexEntry?: StoreOpeningIndexEntryResolvers<ContextType>;
  WeeklyOpeningHours?: WeeklyOpeningHoursResolvers<ContextType>;
}>;

