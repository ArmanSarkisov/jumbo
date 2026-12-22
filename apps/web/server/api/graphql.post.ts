import { compressPayload } from '../utils/compression'
import { validateGraphqlBffPayload } from '../utils/graphqlRequestValidation'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const body = await readBody<unknown>(event)

  const validation = validateGraphqlBffPayload(body)
  if (!validation.ok) {
    throw createError({
      statusCode: validation.statusCode,
      statusMessage: validation.message,
    })
  }

  try {
    const response = await $fetch.raw(config.graphqlEndpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(validation.value),
      timeout: 10000,
      ignoreResponseError: true,
    })

    setResponseStatus(event, response.status)
    setResponseHeader(event, 'cache-control', 'no-store')
    setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
    const serialized =
      typeof response._data === 'string'
        ? response._data
        : JSON.stringify(response._data ?? null)
    const compressed = compressPayload(getRequestHeader(event, 'accept-encoding'), serialized)
    if (compressed) {
      setResponseHeader(event, 'vary', 'Accept-Encoding')
      setResponseHeader(event, 'content-encoding', compressed.encoding)
      return compressed.body
    }
    return serialized
  } catch (error) {
    console.error('[graphql-bff] Upstream GraphQL request failed:', error)
    throw createError({
      statusCode: 502,
      statusMessage: 'Unable to reach the Jumbo Stores GraphQL service',
    })
  }
})
