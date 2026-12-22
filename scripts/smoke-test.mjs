import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT_DIR = resolve(import.meta.dirname, '..')
const DEFAULT_TIMEOUT_MS = 30_000
const POLL_INTERVAL_MS = 250

function parseArgs(argv) {
  const options = {
    waitOnly: false,
    urls: [],
    webUrl: process.env.E2E_BASE_URL || 'http://127.0.0.1:3000',
    subgraphUrl: '',
    timeoutMs: DEFAULT_TIMEOUT_MS,
    expectedRevision: '',
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--wait-only') {
      options.waitOnly = true
    } else if (arg === '--url' && argv[i + 1]) {
      options.urls.push(argv[++i])
    } else if (arg === '--web-url' && argv[i + 1]) {
      options.webUrl = argv[++i]
    } else if (arg === '--subgraph-url' && argv[i + 1]) {
      options.subgraphUrl = argv[++i]
    } else if (arg === '--timeout' && argv[i + 1]) {
      const parsed = Number.parseInt(argv[++i], 10)
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Invalid --timeout value: ${argv[i]}`)
      }
      options.timeoutMs = parsed
    } else if (arg === '--expected-revision' && argv[i + 1]) {
      options.expectedRevision = argv[++i]
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`)
    }
  }

  return options
}

function normalizeBaseUrl(url) {
  return url.replace(/\/+$/, '')
}

async function waitForEndpoint(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  let lastError = 'no response'

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(3_000),
      })
      if (response.ok) {
        return response
      }
      lastError = `HTTP ${response.status}`
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, POLL_INTERVAL_MS))
  }

  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${url} (last error: ${lastError})`)
}

function loadFacetsQueryDocument() {
  const generatedPath = resolve(ROOT_DIR, 'apps/web/app/graphql/generated/graphql.ts')
  const source = readFileSync(generatedPath, 'utf-8')
  const match = source.match(
    /export const GetStoreFilterFacetsDocument = new TypedDocumentString\(`([\s\S]*?)`\)/,
  )
  if (!match?.[1]) {
    throw new Error(`Could not extract GetStoreFilterFacetsDocument from ${generatedPath}`)
  }
  return match[1]
}

async function waitForHealth(url, timeoutMs, expectedRevision) {
  const deadline = Date.now() + timeoutMs
  let lastReason = 'no response'

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(3_000),
      })
      if (response.ok) {
        const payload = await response.json()
        if (payload.status === 'ok' && payload.service === 'jumbo-web') {
          if (!expectedRevision || payload.revision === expectedRevision) {
            return payload
          }
          lastReason = `waiting for revision "${expectedRevision}" (currently "${payload.revision ?? 'undefined'}")`
        } else {
          lastReason = `unexpected payload: ${JSON.stringify(payload)}`
        }
      } else {
        lastReason = `HTTP ${response.status}`
      }
    } catch (error) {
      lastReason = error instanceof Error ? error.message : String(error)
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, POLL_INTERVAL_MS))
  }

  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${url} (${lastReason})`)
}

async function verifyWebStack(webBaseUrl, timeoutMs, expectedRevision) {
  const base = normalizeBaseUrl(webBaseUrl)

  // 1. Liveness probe (also waits for rolling-deploy revision switch when --expected-revision is set)
  const health = await waitForHealth(`${base}/api/health`, timeoutMs, expectedRevision)
  console.log(
    `[smoke] PASS /api/health (version=${health.version ?? 'unknown'}, revision=${health.revision ?? 'unknown'})`,
  )

  // 2. Readiness probe (verifies web -> stores-subgraph private connectivity)
  const readyRes = await waitForEndpoint(`${base}/api/ready`, timeoutMs)
  const ready = await readyRes.json()
  if (ready.status !== 'ready' || ready.upstream?.status !== 'ok' || !ready.upstream?.storeCount) {
    throw new Error(`Unexpected /api/ready payload: ${JSON.stringify(ready)}`)
  }
  console.log(
    `[smoke] PASS /api/ready (stores=${ready.upstream.storeCount}, scheduleVersion=${ready.upstream.scheduleVersion})`,
  )

  // 3. Root redirect to default locale prefix
  const rootRes = await fetch(`${base}/`, {
    redirect: 'manual',
    signal: AbortSignal.timeout(5_000),
  })
  const location = rootRes.headers.get('location') || ''
  if (rootRes.status < 300 || rootRes.status >= 400 || !location.includes('/en-NL')) {
    throw new Error(`Expected redirect to /en-NL from /, got HTTP ${rootRes.status} (${location})`)
  }
  console.log(`[smoke] PASS GET / -> ${rootRes.status} ${location}`)

  // 4. SSR HTML rendering with deterministic timestamp
  const ssrRes = await fetch(`${base}/en-NL?at=2026-01-12T11:00:00Z`, {
    signal: AbortSignal.timeout(10_000),
  })
  const ssrHtml = await ssrRes.text()
  if (!ssrRes.ok || !ssrHtml.includes('Find a Jumbo store near you') || !ssrHtml.includes('806')) {
    throw new Error(
      `SSR verification failed on /en-NL (status=${ssrRes.status}, length=${ssrHtml.length})`,
    )
  }
  console.log(`[smoke] PASS SSR /en-NL (${ssrHtml.length} bytes rendered with store catalog)`)

  // 5. BFF GraphQL allowlisted query (browser -> Nitro BFF -> subgraph)
  const facetsQuery = loadFacetsQueryDocument()
  const gqlRes = await fetch(`${base}/api/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      query: facetsQuery,
      variables: { at: '2026-01-12T11:00:00Z' },
    }),
    signal: AbortSignal.timeout(5_000),
  })
  const gqlPayload = await gqlRes.json()
  const totalStores = gqlPayload?.data?.storeFilterFacets?.totalStores
  if (!gqlRes.ok || totalStores !== 806) {
    throw new Error(
      `Allowlisted BFF GraphQL check failed (status=${gqlRes.status}, payload=${JSON.stringify(gqlPayload)})`,
    )
  }
  console.log(`[smoke] PASS POST /api/graphql allowlisted query (totalStores=${totalStores})`)

  // 6. BFF GraphQL allowlist rejection (defence in depth)
  const rejectedRes = await fetch(`${base}/api/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: '{ __typename }' }),
    signal: AbortSignal.timeout(5_000),
  })
  if (rejectedRes.status !== 400) {
    throw new Error(
      `Expected unallowlisted BFF GraphQL query to return 400, got HTTP ${rejectedRes.status}`,
    )
  }
  console.log('[smoke] PASS POST /api/graphql rejects unallowlisted operations (400)')
}

async function verifySubgraph(subgraphBaseUrl, timeoutMs) {
  const base = normalizeBaseUrl(subgraphBaseUrl)

  const healthRes = await waitForEndpoint(`${base}/health`, timeoutMs)
  const health = await healthRes.json()
  if (health.status !== 'ok' || health.storeCount !== 806) {
    throw new Error(`Unexpected subgraph /health payload: ${JSON.stringify(health)}`)
  }
  console.log(
    `[smoke] PASS subgraph /health (stores=${health.storeCount}, scheduleVersion=${health.scheduleVersion})`,
  )

  const fedRes = await fetch(`${base}/graphql`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: '{ _service { sdl } }' }),
    signal: AbortSignal.timeout(5_000),
  })
  const fedPayload = await fedRes.json()
  const sdl = fedPayload?.data?._service?.sdl
  if (!fedRes.ok || typeof sdl !== 'string' || !sdl.includes('@key(fields: "storeId")')) {
    throw new Error(`Federation _service { sdl } check failed (status=${fedRes.status})`)
  }
  console.log('[smoke] PASS subgraph Federation v2 _service { sdl }')
}

async function main() {
  const options = parseArgs(process.argv.slice(2))

  if (options.waitOnly) {
    if (options.urls.length === 0) {
      throw new Error('--wait-only requires at least one --url <endpoint>')
    }
    await Promise.all(
      options.urls.map(async (url) => {
        await waitForEndpoint(url, options.timeoutMs)
        console.log(`[smoke] READY ${url}`)
      }),
    )
    return
  }

  if (options.subgraphUrl) {
    await verifySubgraph(options.subgraphUrl, options.timeoutMs)
  }
  await verifyWebStack(options.webUrl, options.timeoutMs, options.expectedRevision)
  console.log('[smoke] All verification checks passed.')
}

main().catch((error) => {
  console.error('[smoke] FAILED:', error instanceof Error ? error.message : error)
  process.exit(1)
})
