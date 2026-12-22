import { parsePort } from './config.js'
import { loadDefaultStoreRepository } from './domain/repository.js'
import { createSubgraphHttpServer } from './graphql/server.js'

const SHUTDOWN_TIMEOUT_MS = 8_000

const port = parsePort(process.env.PORT, 4000)
const host = process.env.HOST?.trim() || '0.0.0.0'
const repository = loadDefaultStoreRepository()

const server = createSubgraphHttpServer({ repository })

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(`[stores-subgraph] Failed to start or run HTTP server on ${host}:${port}:`, error)
  process.exit(1)
})

server.listen(port, host, () => {
  console.log(
    `[stores-subgraph] Apollo Federation v2 GraphQL server listening at http://${host}:${port}/graphql (stores=${repository.getAll().length}, scheduleVersion=${repository.scheduleVersion})`,
  )
})

let isShuttingDown = false

const shutdown = (signal: string) => {
  if (isShuttingDown) {
    return
  }
  isShuttingDown = true
  console.log(`[stores-subgraph] Received ${signal}, shutting down gracefully...`)

  const forceTimer = setTimeout(() => {
    console.error(
      `[stores-subgraph] Graceful shutdown exceeded ${SHUTDOWN_TIMEOUT_MS}ms; closing remaining connections.`,
    )
    server.closeAllConnections()
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  forceTimer.unref()

  server.close((error) => {
    clearTimeout(forceTimer)
    if (error) {
      console.error('[stores-subgraph] Error while closing HTTP server:', error)
      process.exit(1)
    }
    process.exit(0)
  })

  // Close idle HTTP/1.1 keep-alive connections immediately so container restarts don't stall
  server.closeIdleConnections()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
