import { spawn } from 'node:child_process'

const subgraphPort = process.env.SUBGRAPH_PORT || '4000'
const webPort = process.env.PORT || '3000'

const subgraph = spawn('node', ['/app/stores-subgraph/dist/index.js'], {
  env: {
    ...process.env,
    PORT: subgraphPort,
    HOST: '127.0.0.1',
  },
  stdio: 'inherit',
})

async function waitForSubgraph(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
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

let web = null

function shutdown(signal) {
  web?.kill(signal)
  subgraph.kill(signal)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

subgraph.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[entrypoint] stores-subgraph exited with code ${code}`)
    web?.kill('SIGTERM')
    process.exit(code)
  }
})

await waitForSubgraph(`http://127.0.0.1:${subgraphPort}/health`)

web = spawn('node', ['/app/web/.output/server/index.mjs'], {
  env: {
    ...process.env,
    PORT: webPort,
    HOST: '0.0.0.0',
    NUXT_GRAPHQL_ENDPOINT: `http://127.0.0.1:${subgraphPort}/graphql`,
  },
  stdio: 'inherit',
})

web.on('exit', (code) => {
  subgraph.kill('SIGTERM')
  process.exit(code ?? 0)
})
