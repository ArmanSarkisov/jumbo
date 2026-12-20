import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSubgraphSchema, type GraphQLResolverMap } from '@apollo/subgraph'
import { parse } from 'graphql'
import { createYoga, type YogaServerOptions } from 'graphql-yoga'
import {
  SERVER_HTTP_TIMEOUTS,
  resolveCorsConfig,
  resolveEnableGraphiql,
} from '../config.js'
import { loadDefaultStoreRepository, type StoreRepository } from '../domain/repository.js'
import type { GraphqlContext } from './context.js'
import { resolvers } from './resolvers.js'

export interface SubgraphAppOptions {
  repository?: StoreRepository
  getNow?: () => Date
  graphqlEndpoint?: string
  enableGraphiql?: boolean
  cors?: YogaServerOptions<object, GraphqlContext>['cors']
}

export function createSubgraphSchema() {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  const sdl = readFileSync(resolve(currentDir, './schema.graphql'), 'utf-8')
  const typeDefs = parse(sdl)

  // @apollo/subgraph's GraphQLResolverMap omits the 3-arg Federation `__resolveReference`
  // signature in its index signature; `resolvers` itself is strictly checked against generated `Resolvers`.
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
  const cors = options.cors !== undefined ? options.cors : resolveCorsConfig()

  return createYoga({
    schema,
    graphqlEndpoint: options.graphqlEndpoint ?? '/graphql',
    graphiql: enableGraphiql,
    landingPage: enableGraphiql,
    cors,
    context: (): GraphqlContext => ({
      repository,
      evaluationDate: getNow(),
    }),
  })
}

export function createSubgraphHttpServer(options: SubgraphAppOptions = {}): Server {
  const repository = options.repository ?? loadDefaultStoreRepository()
  const yoga = createSubgraphYoga({ ...options, repository })

  const server = createServer((req, res) => {
    const rawUrl = req.url ?? '/'
    const queryIndex = rawUrl.indexOf('?')
    const pathname = queryIndex === -1 ? rawUrl : rawUrl.slice(0, queryIndex)
    if (pathname === '/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, {
          allow: 'GET, HEAD',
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
      const headers: Record<string, string | number> = {
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(payload),
        'cache-control': 'no-store',
      }
      if (process.env.BUILD_SHA) {
        headers['x-app-revision'] = process.env.BUILD_SHA
      }
      res.writeHead(200, headers)
      res.end(req.method === 'HEAD' ? undefined : payload)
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
