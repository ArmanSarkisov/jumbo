import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSubgraphSchema, type GraphQLResolverMap } from '@apollo/subgraph'
import { parse } from 'graphql'
import { createYoga, type YogaServerOptions } from 'graphql-yoga'
import {
  SERVER_HTTP_TIMEOUTS,
  SERVER_LIMITS,
  resolveCorsConfig,
  resolveDisableFieldSuggestions,
  resolveDisableIntrospection,
  resolveEnableGraphiql,
} from '../config.js'
import { loadDefaultStoreRepository, type StoreRepository } from '../domain/repository.js'
import type { GraphqlContext } from './context.js'
import { resolvers } from './resolvers.js'
import { createSubgraphSecurityPlugin } from './security.js'

export interface SubgraphAppOptions {
  repository?: StoreRepository
  getNow?: () => Date
  graphqlEndpoint?: string
  enableGraphiql?: boolean
  disableIntrospection?: boolean
  disableFieldSuggestions?: boolean
  maxBodyBytes?: number
  maxQueryDepth?: number
  maxEntityRepresentations?: number
  cors?: YogaServerOptions<object, GraphqlContext>['cors']
}

export function createSubgraphSchema() {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  const sdl = readFileSync(resolve(currentDir, './schema.graphql'), 'utf-8')
  const typeDefs = parse(sdl)

  return buildSubgraphSchema([
    {
      typeDefs,
      resolvers: resolvers as unknown as GraphQLResolverMap<GraphqlContext>,
    },
  ])
}

export function createSubgraphYoga(options: SubgraphAppOptions = {}) {
  const repository = options.repository ?? loadDefaultStoreRepository()
  const getNow = options.getNow ?? (() => new Date())
  const schema = createSubgraphSchema()
  const enableGraphiql = options.enableGraphiql ?? resolveEnableGraphiql()
  const disableIntrospection =
    options.disableIntrospection ?? resolveDisableIntrospection()
  const disableFieldSuggestions =
    options.disableFieldSuggestions ?? resolveDisableFieldSuggestions()
  const cors = options.cors !== undefined ? options.cors : resolveCorsConfig()

  return createYoga({
    schema,
    graphqlEndpoint: options.graphqlEndpoint ?? '/graphql',
    graphiql: enableGraphiql,
    landingPage: enableGraphiql,
    cors,
    plugins: [
      createSubgraphSecurityPlugin({
        disableIntrospection,
        disableFieldSuggestions,
        maxBodyBytes: options.maxBodyBytes,
        maxQueryDepth: options.maxQueryDepth,
        maxEntityRepresentations: options.maxEntityRepresentations,
      }),
    ],
    context: (): GraphqlContext => ({
      repository,
      evaluationDate: getNow(),
    }),
  })
}

export function createSubgraphHttpServer(options: SubgraphAppOptions = {}): Server {
  const repository = options.repository ?? loadDefaultStoreRepository()
  const graphqlEndpoint = options.graphqlEndpoint ?? '/graphql'
  const enableGraphiql = options.enableGraphiql ?? resolveEnableGraphiql()
  const yoga = createSubgraphYoga({ ...options, repository, graphqlEndpoint, enableGraphiql })
  const maxBodyBytes = options.maxBodyBytes ?? SERVER_LIMITS.maxBodyBytes

  const server = createServer((req, res) => {
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('x-frame-options', 'DENY')
    res.setHeader('referrer-policy', 'no-referrer')

    const rawUrl = req.url ?? '/'
    const queryIndex = rawUrl.indexOf('?')
    const pathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex)
    if (pathname === '/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, {
          allow: 'GET, HEAD',
          'cache-control': 'no-store',
          'content-type': 'application/json',
        })
        res.end(JSON.stringify({ error: 'Method Not Allowed' }))
        return
      }
      const payload = JSON.stringify({
        status: 'ok',
        service: 'jumbo-stores-subgraph',
        storeCount: repository.getAll().length,
        scheduleVersion: repository.scheduleVersion,
      })
      res.writeHead(200, {
        'cache-control': 'no-store',
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload),
      })
      res.end(req.method === 'HEAD' ? undefined : payload)
      return
    }

    if (
      pathname === graphqlEndpoint &&
      !enableGraphiql &&
      req.method !== 'POST' &&
      req.method !== 'OPTIONS'
    ) {
      const payload = JSON.stringify({
        errors: [
          {
            message: 'Only POST requests are allowed on the GraphQL endpoint.',
            extensions: { code: 'METHOD_NOT_ALLOWED' },
          },
        ],
      })
      res.writeHead(405, {
        allow: 'POST',
        'cache-control': 'no-store',
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload),
      })
      res.end(req.method === 'HEAD' ? undefined : payload)
      return
    }

    const contentLength = Number(req.headers['content-length'])
    if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
      const payload = JSON.stringify({
        errors: [
          {
            message: `Request body exceeds maximum allowed size (${maxBodyBytes} bytes).`,
            extensions: { code: 'PAYLOAD_TOO_LARGE' },
          },
        ],
      })
      res.writeHead(413, {
        'cache-control': 'no-store',
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload),
      })
      res.end(payload)
      return
    }

    yoga(req, res)
  })

  // Keep keepAliveTimeout < headersTimeout <= requestTimeout per Node.js HTTP server guidance.
  server.keepAliveTimeout = SERVER_HTTP_TIMEOUTS.keepAliveTimeoutMs
  server.headersTimeout = SERVER_HTTP_TIMEOUTS.headersTimeoutMs
  server.requestTimeout = SERVER_HTTP_TIMEOUTS.requestTimeoutMs

  return server
}
