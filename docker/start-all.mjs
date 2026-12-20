import { spawn } from 'node:child_process'

const SHUTDOWN_TIMEOUT_MS = 8_000
const subgraphPort = process.env.SUBGRAPH_PORT || '4000'
const webPort = process.env.PORT || '3000'

if (subgraphPort === webPort) {
  console.error(
    `[entrypoint] Port conflict: PORT (${webPort}) and SUBGRAPH_PORT (${subgraphPort}) must be distinct.`,
  )
  process.exit(1)
}

let isShuttingDown = false
let subgraphExited = false
let webExited = false
let web = null

const subgraph = spawn('node', ['/app/stores-subgraph/dist/index.js'], {
  env: {
    ...process.env,
    PORT: subgraphPort,
    HOST: '127.0.0.1',
  },
  stdio: 'inherit',
})

const subgraphExitPromise = new Promise((resolve) => {
  subgraph.once('exit', (code, signal) => {
    subgraphExited = true
    resolve({ code, signal })
    if (!isShuttingDown) {
      console.error(
        `[entrypoint] stores-subgraph exited unexpectedly (code=${code}, signal=${signal})`,
      )
      const exitCode = typeof code === 'number' && code !== 0 ? code : 1
      void terminateAllAndExit(exitCode)
    }
  })
})

let webExitPromise = Promise.resolve()

async function terminateAllAndExit(exitCode, signal = 'SIGTERM') {
  if (isShuttingDown) {
    return
  }
  isShuttingDown = true

  if (web && !webExited) {
    web.kill(signal)
  }
  if (!subgraphExited) {
    subgraph.kill(signal)
  }

  let timeoutId
  const timeoutPromise = new Promise((resolve) => {
    timeoutId = setTimeout(resolve, SHUTDOWN_TIMEOUT_MS)
  })

  await Promise.race([Promise.all([subgraphExitPromise, webExitPromise]), timeoutPromise])
  clearTimeout(timeoutId)

  if (web && !webExited) {
    web.kill('SIGKILL')
  }
  if (!subgraphExited) {
    subgraph.kill('SIGKILL')
  }

  process.exit(exitCode)
}

process.on('SIGINT', () => {
  void terminateAllAndExit(0, 'SIGINT')
})
process.on('SIGTERM', () => {
  void terminateAllAndExit(0, 'SIGTERM')
})

async function waitForSubgraph(url, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (subgraphExited) {
      throw new Error('stores-subgraph exited before becoming healthy')
    }
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // retry until ready
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`Timed out waiting for stores-subgraph at ${url}`)
}

try {
  await waitForSubgraph(`http://127.0.0.1:${subgraphPort}/health`)
} catch (error) {
  console.error('[entrypoint] Startup failed:', error)
  await terminateAllAndExit(1)
}

if (!isShuttingDown) {
  web = spawn('node', ['/app/web/.output/server/index.mjs'], {
    env: {
      ...process.env,
      PORT: webPort,
      HOST: '0.0.0.0',
      NUXT_GRAPHQL_ENDPOINT: `http://127.0.0.1:${subgraphPort}/graphql`,
    },
    stdio: 'inherit',
  })

  webExitPromise = new Promise((resolve) => {
    web.once('exit', (code, signal) => {
      webExited = true
      resolve({ code, signal })
      if (!isShuttingDown) {
        const exitCode = typeof code === 'number' && code !== 0 ? code : 1
        console.error(`[entrypoint] web exited unexpectedly (code=${code}, signal=${signal})`)
        void terminateAllAndExit(exitCode)
      }
    })
  })
}
