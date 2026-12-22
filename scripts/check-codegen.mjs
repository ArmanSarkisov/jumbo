import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { relative, resolve } from 'node:path'

const ROOT_DIR = resolve(import.meta.dirname, '..')
const GENERATED_DIRS = [
  'apps/stores-subgraph/src/graphql/generated',
  'apps/web/app/graphql/generated',
]

function snapshotDirectory(baseDir, outputMap) {
  if (!existsSync(baseDir)) {
    return
  }
  const entries = readdirSync(baseDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )
  for (const entry of entries) {
    const fullPath = resolve(baseDir, entry.name)
    if (entry.isDirectory()) {
      snapshotDirectory(fullPath, outputMap)
    } else if (entry.isFile()) {
      const rel = relative(ROOT_DIR, fullPath)
      const hash = createHash('sha256').update(readFileSync(fullPath)).digest('hex')
      outputMap.set(rel, hash)
    }
  }
}

function captureSnapshot() {
  const files = new Map()
  for (const relativeDir of GENERATED_DIRS) {
    snapshotDirectory(resolve(ROOT_DIR, relativeDir), files)
  }
  return files
}

const before = captureSnapshot()

for (const relativeDir of GENERATED_DIRS) {
  rmSync(resolve(ROOT_DIR, relativeDir), { recursive: true, force: true })
}

execFileSync('pnpm', ['codegen'], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
})

const after = captureSnapshot()
const differences = []

for (const [file, hash] of before) {
  if (!after.has(file)) {
    differences.push(`stale file removed: ${file}`)
  } else if (after.get(file) !== hash) {
    differences.push(`outdated content:   ${file}`)
  }
}

for (const file of after.keys()) {
  if (!before.has(file)) {
    differences.push(`missing file added: ${file}`)
  }
}

if (differences.length > 0) {
  console.error('\n[codegen:check] Generated GraphQL artifacts were out of date:')
  for (const line of differences) {
    console.error(`  - ${line}`)
  }
  console.error('\nThe files have been regenerated. Review and commit the updated artifacts.')
  process.exit(1)
}

console.log('[codegen:check] GraphQL generated artifacts are up to date.')
