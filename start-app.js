#!/usr/bin/env node
// Starts the server (http://localhost:3001) and the webapp (http://localhost:3000)
// together, with prefixed output. Ctrl+C stops both; if either exits, the other is stopped too.
//
// Usage: node start-app.js

import { spawn, spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const isWindows = process.platform === 'win32'

const apps = [
  { name: 'server', dir: 'server', color: 36 }, // cyan
  { name: 'webapp', dir: 'webapp', color: 35 }, // magenta
]

const width = Math.max(...apps.map((a) => a.name.length))
const children = []
let shuttingDown = false

function prefixLines(stream, out, label) {
  let buffer = ''
  stream.setEncoding('utf8')
  stream.on('data', (chunk) => {
    buffer += chunk
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop()
    for (const line of lines) out.write(`${label} ${line}\n`)
  })
  stream.on('end', () => {
    if (buffer) out.write(`${label} ${buffer}\n`)
  })
}

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  if (isWindows) {
    // pnpm runs through a shell on Windows; kill the whole process tree.
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM') // negative pid = the child's process group
    } catch {
      child.kill('SIGTERM')
    }
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) killTree(child)
  process.exitCode = code
}

for (const app of apps) {
  const label = `\x1b[${app.color}m[${app.name.padEnd(width)}]\x1b[0m`
  // On Windows pnpm is pnpm.cmd and needs a shell; a single command string avoids Node's DEP0190 warning.
  const child = spawn(isWindows ? 'pnpm dev' : 'pnpm', isWindows ? [] : ['dev'], {
    cwd: join(root, app.dir),
    shell: isWindows,
    detached: !isWindows, // own process group on POSIX so the whole tree can be killed
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  children.push(child)

  prefixLines(child.stdout, process.stdout, label)
  prefixLines(child.stderr, process.stderr, label)

  child.on('error', (err) => {
    console.error(`${label} failed to start: ${err.message}`)
    shutdown(1)
  })
  child.on('exit', (code, signal) => {
    if (shuttingDown) return
    console.error(`${label} exited (${signal ?? `code ${code}`}), stopping the others`)
    shutdown(code || 1)
  })
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
