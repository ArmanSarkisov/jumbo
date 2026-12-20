import { PassThrough } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { computeOpenStoreIds } from '@jumbo/opening-hours'
import { describe, expect, it } from 'vitest'
import {
  SERVER_HTTP_TIMEOUTS,
  parsePort,
  resolveCorsConfig,
  resolveEnableGraphiql,
} from '../src/config.js'
import { loadDefaultStoreRepository } from '../src/domain/repository.js'
import { createSubgraphHttpServer, createSubgraphYoga } from '../src/graphql/server.js'

const FIXED_NOW = new Date('2026-01-12T11:00:00.000Z') // Monday 12:00 CET
const repo = loadDefaultStoreRepository()
const yoga = createSubgraphYoga({
  repository: repo,
  getNow: () => FIXED_NOW,
})

interface GraphqlResponse<TData> {
  data?: TData
  errors?: Array<{ message: string; extensions?: { code?: string } }>
}

async function executeGraphql<TData>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<GraphqlResponse<TData>> {
  const response = await yoga.fetch('http://localhost:4000/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  return (await response.json()) as GraphqlResponse<TData>
}

async function invokeHttpHandler(
  server: ReturnType<typeof createSubgraphHttpServer>,
  method: string,
  url: string,
): Promise<{ statusCode: number; headers: Record<string, string | number | string[]>; body: string }> {
  return new Promise((resolve) => {
    const reqStream = new PassThrough()
    const req = Object.assign(reqStream, {
      method,
      url,
      headers: { host: 'localhost:4000' },
      socket: { remoteAddress: '127.0.0.1' },
    }) as unknown as IncomingMessage

    const chunks: Buffer[] = []
    const headers: Record<string, string | number | string[]> = {}

    const res = Object.assign(new PassThrough(), {
      statusCode: 200,
      setHeader(name: string, value: string | number | string[]) {
        headers[name.toLowerCase()] = value
      },
      getHeader(name: string) {
        return headers[name.toLowerCase()]
      },
      writeHead(code: number, hdrs?: Record<string, string | number | string[]>) {
        this.statusCode = code
        if (hdrs) {
          for (const [key, val] of Object.entries(hdrs)) {
            headers[key.toLowerCase()] = val
          }
        }
        return this
      },
      write(chunk: Buffer | string) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
        return true
      },
      end(chunk?: Buffer | string) {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
        }
        resolve({
          statusCode: this.statusCode,
          headers,
          body: Buffer.concat(chunks).toString('utf-8'),
        })
        return this
      },
    }) as unknown as ServerResponse

    server.emit('request', req, res)
    reqStream.end()
  })
}

describe('Apollo Federation v2 stores-subgraph GraphQL server', () => {
  it('exposes Federation v2 _service SDL containing @key(fields: "storeId")', async () => {
    const result = await executeGraphql<{ _service: { sdl: string } }>(`
      query SubgraphSdl {
        _service {
          sdl
        }
      }
    `)

    expect(result.errors).toBeUndefined()
    expect(result.data?._service.sdl).toContain('@key(fields: "storeId")')
    expect(result.data?._service.sdl).toContain('type Store')
  })

  it('resolves Store entities via Apollo Federation _entities preserving order, duplicates, nulls, and openingStatus', async () => {
    const result = await executeGraphql<{
      _entities: Array<{
        storeId: string
        name: string
        address: { displayCity: string }
        openingStatus: { isOpen: boolean; closesAt: string | null }
      } | null>
    }>(
      `
      query ResolveStoreEntities($representations: [_Any!]!) {
        _entities(representations: $representations) {
          ... on Store {
            storeId
            name
            address {
              displayCity
            }
            openingStatus {
              isOpen
              closesAt
            }
          }
        }
      }
    `,
      {
        representations: [
          { __typename: 'Store', storeId: '3126' },
          { __typename: 'Store', storeId: 'DOES_NOT_EXIST' },
          { __typename: 'Store', storeId: '3126' },
        ],
      },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?._entities).toEqual([
      {
        storeId: '3126',
        name: 'Jumbo Eindhoven Nederlandplein',
        address: { displayCity: 'Eindhoven' },
        openingStatus: { isOpen: true, closesAt: '21:00' },
      },
      null,
      {
        storeId: '3126',
        name: 'Jumbo Eindhoven Nederlandplein',
        address: { displayCity: 'Eindhoven' },
        openingStatus: { isOpen: true, closesAt: '21:00' },
      },
    ])
  })

  it('serves Query.store for existing, missing, and explicit at override lookups', async () => {
    const result = await executeGraphql<{
      found: { storeId: string; openingStatus: { isOpen: boolean } } | null
      foundClosed: { storeId: string; openingStatus: { isOpen: boolean } } | null
      missing: { storeId: string } | null
    }>(`
      query SingleStoreLookups {
        found: store(storeId: "3126") {
          storeId
          openingStatus {
            isOpen
          }
        }
        foundClosed: store(storeId: "3126", at: "2026-01-12T21:00:00Z") {
          storeId
          openingStatus {
            isOpen
          }
        }
        missing: store(storeId: "NON_EXISTENT_ID") {
          storeId
        }
      }
    `)

    expect(result.errors).toBeUndefined()
    expect(result.data?.found).toEqual({
      storeId: '3126',
      openingStatus: { isOpen: true },
    })
    expect(result.data?.foundClosed).toEqual({
      storeId: '3126',
      openingStatus: { isOpen: false },
    })
    expect(result.data?.missing).toBeNull()
  })

  it('serves Query.storeSuggestions for valid, empty, and limit=1 queries', async () => {
    const result = await executeGraphql<{
      eindhoven: Array<{ id: string; kind: string; label: string; matchCount: number | null }>
      empty: Array<{ id: string }>
      limited: Array<{ id: string; kind: string }>
    }>(`
      query SuggestionsSuite {
        eindhoven: storeSuggestions(query: "eindh", limit: 6) {
          id
          kind
          label
          matchCount
        }
        empty: storeSuggestions(query: "   ") {
          id
        }
        limited: storeSuggestions(query: "eindhoven", limit: 1) {
          id
          kind
        }
      }
    `)

    expect(result.errors).toBeUndefined()
    expect(result.data?.eindhoven[0]).toMatchObject({
      id: 'city:eindhoven',
      kind: 'CITY',
      label: 'Eindhoven',
      matchCount: 14,
    })
    expect(result.data?.empty).toEqual([])
    expect(result.data?.limited).toEqual([{ id: 'city:eindhoven', kind: 'CITY' }])
  })

  it('rejects invalid non-empty at arguments with BAD_USER_INPUT and honors context.evaluationDate on blank at', async () => {
    const invalidStores = await executeGraphql(`
      query InvalidAtStores {
        stores(page: 1, pageSize: 1, at: "not-a-date") {
          asOf
        }
      }
    `)
    expect(invalidStores.errors).toHaveLength(1)
    expect(invalidStores.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')

    const invalidFacets = await executeGraphql(`
      query InvalidAtFacets {
        storeFilterFacets(at: "2026-13-45") {
          asOf
        }
      }
    `)
    expect(invalidFacets.errors).toHaveLength(1)
    expect(invalidFacets.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')

    const invalidPins = await executeGraphql(`
      query InvalidAtPins {
        storeMapPins(at: "bad-timestamp") {
          storeId
        }
      }
    `)
    expect(invalidPins.errors).toHaveLength(1)
    expect(invalidPins.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')

    const invalidStore = await executeGraphql(`
      query InvalidAtSingleStore {
        store(storeId: "3126", at: "invalid") {
          storeId
        }
      }
    `)
    expect(invalidStore.errors).toHaveLength(1)
    expect(invalidStore.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT')

    // Whitespace-only at falls back to deterministic context.evaluationDate (matching serverTime)
    const blankAt = await executeGraphql<{
      stores: { asOf: string }
      storeFilterFacets: { asOf: string }
      serverTime: string
    }>(`
      query BlankAtFallback {
        stores(page: 1, pageSize: 1, at: "   ") {
          asOf
        }
        storeFilterFacets(at: "   ") {
          asOf
        }
        serverTime
      }
    `)
    expect(blankAt.errors).toBeUndefined()
    expect(blankAt.data?.stores.asOf).toBe(FIXED_NOW.toISOString())
    expect(blankAt.data?.storeFilterFacets.asOf).toBe(FIXED_NOW.toISOString())
    expect(blankAt.data?.serverTime).toBe(FIXED_NOW.toISOString())
  })

  it('isolates distinct at arguments across aliased multi-root fields without mutating context', async () => {
    const result = await executeGraphql<{
      day: { asOf: string; items: Array<{ openingStatus: { isOpen: boolean } }> }
      night: { asOf: string; items: Array<{ openingStatus: { isOpen: boolean } }> }
      defaultStore: { openingStatus: { isOpen: boolean } } | null
      serverTime: string
    }>(`
      query MultiRootAtIsolation {
        day: stores(filter: { query: "3126" }, page: 1, pageSize: 1, at: "2026-01-12T10:00:00Z") {
          asOf
          items {
            openingStatus {
              isOpen
            }
          }
        }
        night: stores(filter: { query: "3126" }, page: 1, pageSize: 1, at: "2026-01-12T22:00:00Z") {
          asOf
          items {
            openingStatus {
              isOpen
            }
          }
        }
        defaultStore: store(storeId: "3126") {
          openingStatus {
            isOpen
          }
        }
        serverTime
      }
    `)

    expect(result.errors).toBeUndefined()
    expect(result.data?.day.asOf).toBe('2026-01-12T10:00:00.000Z')
    expect(result.data?.day.items[0]?.openingStatus.isOpen).toBe(true)
    expect(result.data?.night.asOf).toBe('2026-01-12T22:00:00.000Z')
    expect(result.data?.night.items[0]?.openingStatus.isOpen).toBe(false)
    expect(result.data?.defaultStore?.openingStatus.isOpen).toBe(true)
    expect(result.data?.serverTime).toBe(FIXED_NOW.toISOString())
  })

  it('serves paginated stores, deterministic opening status, and openNow-consistent map pins', async () => {
    const storesResult = await executeGraphql<{
      stores: {
        totalCount: number
        page: number
        totalPages: number
        items: Array<{
          storeId: string
          openingStatus: { isOpen: boolean; nextOpening: { relation: string; opensAt: string } | null }
        }>
      }
    }>(
      `
      query PaginatedClosed($at: String) {
        stores(filter: { query: "3126" }, page: 1, pageSize: 12, at: $at) {
          totalCount
          page
          totalPages
          items {
            storeId
            openingStatus {
              isOpen
              nextOpening {
                relation
                opensAt
              }
            }
          }
        }
      }
    `,
      {
        // Monday 2026-01-12 22:00 CET (after 21:00 closing) -> Tomorrow at 08:00
        at: '2026-01-12T21:00:00Z',
      },
    )

    expect(storesResult.errors).toBeUndefined()
    expect(storesResult.data?.stores.totalCount).toBeGreaterThanOrEqual(1)
    expect(storesResult.data?.stores.items[0]?.storeId).toBe('3126')
    expect(storesResult.data?.stores.items[0]?.openingStatus.isOpen).toBe(false)
    expect(storesResult.data?.stores.items[0]?.openingStatus.nextOpening).toEqual({
      relation: 'TOMORROW',
      opensAt: '08:00',
    })

    const mapPinsResult = await executeGraphql<{
      allPins: Array<{ storeId: string; isOpen: boolean }>
      openPins: Array<{ storeId: string; isOpen: boolean }>
    }>(`
      query MapPinsParity {
        allPins: storeMapPins {
          storeId
          isOpen
        }
        openPins: storeMapPins(filter: { openNow: true }) {
          storeId
          isOpen
        }
      }
    `)

    expect(mapPinsResult.errors).toBeUndefined()
    // 806 total - 16 with (0,0) = 790 valid NL map pins
    expect(mapPinsResult.data?.allPins).toHaveLength(790)

    const expectedOpenIds = computeOpenStoreIds(repo.getAll(), FIXED_NOW.getTime())
    const expectedOpenWithCoords = new Set(
      repo
        .getAll()
        .filter((store) => store.coordinates !== null && expectedOpenIds.has(store.storeId))
        .map((store) => store.storeId),
    )

    const returnedOpenPins = mapPinsResult.data?.openPins ?? []
    expect(returnedOpenPins.every((pin) => pin.isOpen)).toBe(true)
    expect(new Set(returnedOpenPins.map((pin) => pin.storeId))).toEqual(expectedOpenWithCoords)
  })

  it('returns consistent asOf, scheduleVersion, serverTime, and compact storeOpeningIndex', async () => {
    const snapshotResult = await executeGraphql<{
      stores: { asOf: string; scheduleVersion: string }
      storeFilterFacets: { asOf: string; scheduleVersion: string; openNowCount: number }
      storeOpeningIndex: {
        scheduleVersion: string
        serverTime: string
        entries: Array<{ storeId: string; openingHours: { monday: { opensAt: string; closesAt: string } | null } }>
      }
      serverTime: string
    }>(`
      query SnapshotAndIndex {
        stores(page: 1, pageSize: 1) {
          asOf
          scheduleVersion
        }
        storeFilterFacets {
          asOf
          scheduleVersion
          openNowCount
        }
        storeOpeningIndex {
          scheduleVersion
          serverTime
          entries {
            storeId
            openingHours {
              monday {
                opensAt
                closesAt
              }
            }
          }
        }
        serverTime
      }
    `)

    expect(snapshotResult.errors).toBeUndefined()
    const data = snapshotResult.data!
    expect(data.stores.asOf).toBe('2026-01-12T11:00:00.000Z')
    expect(data.storeFilterFacets.asOf).toBe(data.stores.asOf)
    expect(data.serverTime).toBe(data.stores.asOf)
    expect(data.stores.scheduleVersion).toMatch(/^v1-[0-9a-f]{12}$/)
    expect(data.storeOpeningIndex.scheduleVersion).toBe(data.stores.scheduleVersion)
    expect(data.storeOpeningIndex.entries).toHaveLength(806)
  })
})

describe('Subgraph HTTP server, /health endpoint, and configuration helpers', () => {
  it('validates PORT configuration fail-fast', () => {
    expect(parsePort(undefined)).toBe(4000)
    expect(parsePort('4001')).toBe(4001)
    expect(parsePort(' 8080 ')).toBe(8080)
    expect(() => parsePort('')).toThrow(/Invalid PORT/)
    expect(() => parsePort('   ')).toThrow(/Invalid PORT/)
    expect(() => parsePort('abc')).toThrow(/Invalid PORT/)
    expect(() => parsePort('0')).toThrow(/Invalid PORT/)
    expect(() => parsePort('65536')).toThrow(/Invalid PORT/)
    expect(() => parsePort('4000.5')).toThrow(/Invalid PORT/)
  })

  it('resolves ENABLE_GRAPHIQL and CORS_ORIGIN defaults by NODE_ENV with explicit overrides', () => {
    expect(resolveEnableGraphiql(undefined, 'development')).toBe(true)
    expect(resolveEnableGraphiql(undefined, 'production')).toBe(false)
    expect(resolveEnableGraphiql('true', 'production')).toBe(true)
    expect(resolveEnableGraphiql('false', 'development')).toBe(false)
    expect(() => resolveEnableGraphiql('maybe', 'production')).toThrow(/Invalid ENABLE_GRAPHIQL/)

    expect(resolveCorsConfig(undefined, 'development')).toEqual({
      origin: '*',
      methods: ['GET', 'POST', 'OPTIONS'],
    })
    expect(resolveCorsConfig(undefined, 'production')).toBe(false)
    expect(resolveCorsConfig('false', 'development')).toBe(false)
    expect(resolveCorsConfig('*', 'production')).toEqual({
      origin: '*',
      methods: ['GET', 'POST', 'OPTIONS'],
    })
    expect(resolveCorsConfig('https://jumbo.com', 'production')).toEqual({
      origin: 'https://jumbo.com',
      methods: ['GET', 'POST', 'OPTIONS'],
    })
    expect(resolveCorsConfig('https://a.example, https://b.example', 'production')).toEqual({
      origin: ['https://a.example', 'https://b.example'],
      methods: ['GET', 'POST', 'OPTIONS'],
    })
  })

  it('handles GET/HEAD /health (with or without query string), rejects POST /health, and configures HTTP timeouts', async () => {
    const server = createSubgraphHttpServer({
      repository: repo,
      getNow: () => FIXED_NOW,
      enableGraphiql: false,
      cors: false,
    })

    expect(server.keepAliveTimeout).toBe(SERVER_HTTP_TIMEOUTS.keepAliveTimeoutMs)
    expect(server.headersTimeout).toBe(SERVER_HTTP_TIMEOUTS.headersTimeoutMs)
    expect(server.requestTimeout).toBe(SERVER_HTTP_TIMEOUTS.requestTimeoutMs)

    const getHealth = await invokeHttpHandler(server, 'GET', '/health')
    expect(getHealth.statusCode).toBe(200)
    expect(JSON.parse(getHealth.body)).toEqual({
      status: 'ok',
      service: 'jumbo-stores-subgraph',
      storeCount: 806,
      scheduleVersion: repo.scheduleVersion,
    })

    const getHealthWithQuery = await invokeHttpHandler(server, 'GET', '/health?probe=1')
    expect(getHealthWithQuery.statusCode).toBe(200)
    expect(JSON.parse(getHealthWithQuery.body).status).toBe('ok')

    const headHealth = await invokeHttpHandler(server, 'HEAD', '/health')
    expect(headHealth.statusCode).toBe(200)
    expect(headHealth.body).toBe('')

    const postHealth = await invokeHttpHandler(server, 'POST', '/health')
    expect(postHealth.statusCode).toBe(405)
    expect(postHealth.headers.allow).toBe('GET, HEAD')
  })
})
