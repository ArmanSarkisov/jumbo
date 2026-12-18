import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSubgraphSchema } from '@apollo/subgraph'
import { parse } from 'graphql'
import { createYoga } from 'graphql-yoga'
import { loadDefaultStoreRepository, type StoreRepository } from '../domain/repository.js'
import type { GraphqlContext } from './context.js'
import { resolvers } from './resolvers.js'

export interface SubgraphAppOptions {
  repository?: StoreRepository
  getNow?: () => Date
  graphqlEndpoint?: string
}

export function createSubgraphSchema() {
  const currentDir = dirname(fileURLToPath(import.meta.url))
  const sdl = readFileSync(resolve(currentDir, './schema.graphql'), 'utf-8')
  const typeDefs = parse(sdl)

  // @apollo/subgraph returns a Federation v2 GraphQLSchema with `_service { sdl }` & `_entities`
  return buildSubgraphSchema([{ typeDefs, resolvers: resolvers as never }])
}

export function createSubgraphYoga(options: SubgraphAppOptions = {}) {
  const repository = options.repository ?? loadDefaultStoreRepository()
  const getNow = options.getNow ?? (() => new Date())
  const schema = createSubgraphSchema()

  return createYoga({
    schema,
    graphqlEndpoint: options.graphqlEndpoint ?? '/graphql',
    landingPage: true,
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'OPTIONS'],
    },
    context: (): GraphqlContext => ({
      repository,
      evaluationDate: getNow(),
    }),
  })
}

export function createSubgraphHttpServer(options: SubgraphAppOptions = {}): Server {
  const repository = options.repository ?? loadDefaultStoreRepository()
  const yoga = createSubgraphYoga({ ...options, repository })

  return createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(
        JSON.stringify({
          status: 'ok',
          service: 'jumbo-stores-subgraph',
          storeCount: repository.getAll().length,
        }),
      )
      return
    }

    yoga(req, res)
  })
}
