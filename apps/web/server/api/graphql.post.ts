export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const body = await readBody<{
    query?: string
    variables?: Record<string, unknown>
    operationName?: string
  }>(event)

  if (!body || typeof body.query !== 'string') {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid GraphQL request payload',
    })
  }

  try {
    const response = await $fetch.raw(config.graphqlEndpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(body),
      timeout: 10000,
    })

    setResponseStatus(event, response.status)
    setResponseHeader(event, 'cache-control', 'no-store')
    return response._data
  } catch (error) {
    throw createError({
      statusCode: 502,
      statusMessage: 'Unable to reach the Jumbo Stores GraphQL service',
      data: {
        message: error instanceof Error ? error.message : 'Upstream GraphQL error',
      },
    })
  }
})
