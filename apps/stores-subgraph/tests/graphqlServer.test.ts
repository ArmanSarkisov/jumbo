import { describe, expect, it } from 'vitest'
import { createSubgraphYoga } from '../src/graphql/server.js'

const yoga = createSubgraphYoga({
  getNow: () => new Date('2026-01-12T11:00:00Z'), // Monday 12:00 CET
})

async function executeGraphql<TData>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<{ data?: TData; errors?: Array<{ message: string }> }> {
  const response = await yoga.fetch('http://localhost:4000/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  return (await response.json()) as { data?: TData; errors?: Array<{ message: string }> }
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

  it('resolves Store entities via Apollo Federation _entities query', async () => {
    const result = await executeGraphql<{
      _entities: Array<{ storeId: string; name: string; address: { displayCity: string } } | null>
    }>(
      `
      query ResolveStoreEntity($representations: [_Any!]!) {
        _entities(representations: $representations) {
          ... on Store {
            storeId
            name
            address {
              displayCity
            }
          }
        }
      }
    `,
      {
        representations: [{ __typename: 'Store', storeId: '3126' }],
      },
    )

    expect(result.errors).toBeUndefined()
    expect(result.data?._entities).toEqual([
      {
        storeId: '3126',
        name: 'Jumbo Eindhoven Nederlandplein',
        address: { displayCity: 'Eindhoven' },
      },
    ])
  })

  it('serves paginated stores, deterministic opening status, autocomplete, and map pins', async () => {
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
      storeMapPins: Array<{ storeId: string; latitude: number; longitude: number }>
    }>(`
      query AllMapPins {
        storeMapPins {
          storeId
          latitude
          longitude
        }
      }
    `)

    expect(mapPinsResult.errors).toBeUndefined()
    // 806 total - 16 with (0,0) = 790 valid NL map pins
    expect(mapPinsResult.data?.storeMapPins).toHaveLength(790)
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
