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
    return response._data
  } catch (error) {
    console.error('[graphql-bff] Upstream GraphQL request failed:', error)
    throw createError({
      statusCode: 502,
      statusMessage: 'Unable to reach the Jumbo Stores GraphQL service',
    })
  }
})
