import {
  GetStoreByIdDocument,
  GetStoreFilterFacetsDocument,
  GetStoreMapPinsDocument,
  GetStoreOpeningIndexDocument,
  GetStoreSuggestionsDocument,
  GetStoresDocument,
} from '../../app/graphql/generated/graphql'

const ALLOWED_QUERIES = new Set<string>([
  GetStoresDocument.toString(),
  GetStoreFilterFacetsDocument.toString(),
  GetStoreByIdDocument.toString(),
  GetStoreSuggestionsDocument.toString(),
  GetStoreMapPinsDocument.toString(),
  GetStoreOpeningIndexDocument.toString(),
])

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const body = await readBody<{
    query?: string
    variables?: Record<string, unknown>
    operationName?: string
  }>(event)

  if (!body || typeof body.query !== 'string' || !ALLOWED_QUERIES.has(body.query)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Unsupported GraphQL operation',
    })
  }

  try {
    const response = await $fetch.raw(config.graphqlEndpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        query: body.query,
        variables: body.variables ?? {},
        operationName: body.operationName,
      }),
      timeout: 10000,
      ignoreResponseError: true,
    })

    setResponseStatus(event, response.status)
    setResponseHeader(event, 'cache-control', 'no-store')
    return response._data
  } catch (error) {
    console.error('[graphql-bff] Upstream GraphQL request failed:', error)
    throw createError({
      statusCode: 502,
      statusMessage: 'Unable to reach the Jumbo Stores GraphQL service',
    })
  }
})
