import { createSubgraphHttpServer } from './graphql/server.js'

const port = Number(process.env.PORT ?? 4000)
const host = process.env.HOST ?? '0.0.0.0'

const server = createSubgraphHttpServer()

server.listen(port, host, () => {
  console.log(
    `[stores-subgraph] Apollo Federation v2 GraphQL server listening at http://${host}:${port}/graphql`,
  )
})

const shutdown = (signal: string) => {
  console.log(`[stores-subgraph] Received ${signal}, shutting down gracefully...`)
  server.close(() => {
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
