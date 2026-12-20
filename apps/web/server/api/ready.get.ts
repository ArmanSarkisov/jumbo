interface UpstreamHealthPayload {
  status?: string
  service?: string
  storeCount?: number
  scheduleVersion?: string
}

const UPSTREAM_HEALTH_TIMEOUT_MS = 3_000

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')

  const config = useRuntimeConfig(event)
  const version = process.env.APP_VERSION || '1.0.0'
  const revision = process.env.BUILD_SHA || 'dev'

  let upstreamHealthUrl: string
  try {
    upstreamHealthUrl = new URL('/health', config.graphqlEndpoint).toString()
  } catch {
    setResponseStatus(event, 503)
    return {
      status: 'degraded',
      service: 'jumbo-web',
      version,
      revision,
      upstream: {
        status: 'misconfigured',
      },
    }
  }

  try {
    const upstream = await $fetch<UpstreamHealthPayload>(upstreamHealthUrl, {
      method: 'GET',
      timeout: UPSTREAM_HEALTH_TIMEOUT_MS,
      retry: 0,
    })

    if (upstream?.status !== 'ok') {
      setResponseStatus(event, 503)
      return {
        status: 'degraded',
        service: 'jumbo-web',
        version,
        revision,
        upstream: {
          status: 'unhealthy',
        },
      }
    }

    return {
      status: 'ready',
      service: 'jumbo-web',
      version,
      revision,
      upstream: {
        status: 'ok',
        service: upstream.service ?? 'jumbo-stores-subgraph',
        storeCount: upstream.storeCount ?? null,
        scheduleVersion: upstream.scheduleVersion ?? null,
      },
    }
  } catch {
    setResponseStatus(event, 503)
    return {
      status: 'degraded',
      service: 'jumbo-web',
      version,
      revision,
      upstream: {
        status: 'unreachable',
      },
    }
  }
})
