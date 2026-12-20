const DEFAULT_PORT = 4000
const DEFAULT_CORS_METHODS = ['GET', 'POST', 'OPTIONS']

export const SERVER_HTTP_TIMEOUTS = {
  keepAliveTimeoutMs: 10_000,
  headersTimeoutMs: 15_000,
  requestTimeoutMs: 30_000,
} as const

/**
 * Defensive GraphQL and HTTP limits protecting the subgraph against
 * query amplification, oversized payloads, and search-token CPU exhaustion.
 */
export const SERVER_LIMITS = {
  maxBodyBytes: 65_536,
  maxQueryDepth: 8,
  maxAliases: 15,
  maxRootFields: 20,
  maxEntityRepresentations: 100,
  maxQueryLength: 200,
  maxQueryTokens: 12,
  maxCityLength: 100,
  maxStoreIdLength: 64,
  maxLocationTypes: 10,
} as const

/**
 * Validates and parses a TCP port string (`1..65535`). Falls back to `defaultPort`
 * only when `rawPort` is `undefined`; empty strings and non-integer values fail fast.
 */
export function parsePort(
  rawPort: string | undefined,
  defaultPort: number = DEFAULT_PORT,
): number {
  if (rawPort === undefined) {
    return defaultPort
  }
  const trimmed = rawPort.trim()
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid PORT "${rawPort}": expected an integer between 1 and 65535.`)
  }
  const parsed = Number.parseInt(trimmed, 10)
  if (parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT "${rawPort}": must be between 1 and 65535.`)
  }
  return parsed
}

function parseBooleanEnv(
  envName: string,
  envValue: string | undefined,
  fallback: boolean,
): boolean {
  if (envValue !== undefined && envValue.trim() !== '') {
    const normalized = envValue.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
    throw new Error(`Invalid ${envName} "${envValue}": expected "true" or "false".`)
  }
  return fallback
}

/**
 * Resolves whether GraphiQL / landing page should be enabled.
 * Defaults to `true` outside production and `false` in production unless overridden via `ENABLE_GRAPHIQL`.
 */
export function resolveEnableGraphiql(
  envValue: string | undefined = process.env.ENABLE_GRAPHIQL,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return parseBooleanEnv('ENABLE_GRAPHIQL', envValue, nodeEnv !== 'production')
}

/**
 * Resolves whether GraphQL schema introspection (`__schema`, `__type`) should be disabled.
 * Defaults to disabled (`true`) in production and enabled (`false`) in development/test
 * unless overridden via `DISABLE_INTROSPECTION`.
 */
export function resolveDisableIntrospection(
  envValue: string | undefined = process.env.DISABLE_INTROSPECTION,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return parseBooleanEnv('DISABLE_INTROSPECTION', envValue, nodeEnv === 'production')
}

/**
 * Resolves whether GraphQL "Did you mean ...?" field suggestions should be stripped from
 * validation errors. Defaults to stripped (`true`) in production unless overridden via
 * `DISABLE_FIELD_SUGGESTIONS`.
 */
export function resolveDisableFieldSuggestions(
  envValue: string | undefined = process.env.DISABLE_FIELD_SUGGESTIONS,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return parseBooleanEnv('DISABLE_FIELD_SUGGESTIONS', envValue, nodeEnv === 'production')
}

/**
 * Resolves CORS policy for the subgraph HTTP endpoint.
 * Defaults to wildcard `*` in development and disabled (`false`) in production unless `CORS_ORIGIN` is set.
 * Supports `*`, `false`/`none`, or comma-separated origin lists.
 */
export function resolveCorsConfig(
  envValue: string | undefined = process.env.CORS_ORIGIN,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): false | { origin: string | string[]; methods: string[] } {
  if (envValue !== undefined) {
    const trimmed = envValue.trim()
    if (!trimmed || trimmed.toLowerCase() === 'false' || trimmed.toLowerCase() === 'none') {
      return false
    }
    if (trimmed === '*') {
      return { origin: '*', methods: [...DEFAULT_CORS_METHODS] }
    }
    const origins = trimmed
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
    if (origins.length === 0) {
      return false
    }
    return {
      origin: origins.length === 1 ? origins[0]! : origins,
      methods: [...DEFAULT_CORS_METHODS],
    }
  }

  if (nodeEnv === 'production') {
    return false
  }
  return { origin: '*', methods: [...DEFAULT_CORS_METHODS] }
}
