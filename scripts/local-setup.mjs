#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWindows = process.platform === 'win32'
const pnpmCommand = 'pnpm'
const apiEnvPath = join(rootDir, 'apps/api/.env')
const webEnvPaths = [join(rootDir, 'apps/web/.env.local'), join(rootDir, 'apps/web/.env')]

const parseEnvFile = (filePath) => {
  const values = new Map()
  for (const line of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const separator = trimmed.indexOf('=')
    if (separator === -1) continue
    const key = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    values.set(key, value)
  }
  return values
}

const fail = (message) => {
  console.error(`\n${message}\n`)
  process.exit(1)
}

const quoteShellArg = (arg) => (/[\s"&|<>^]/.test(arg) ? `"${arg.replaceAll('"', '\\"')}"` : arg)

const runPnpm = (args, label) => {
  console.log(`\n> ${label}`)
  const result = isWindows
    ? spawnSync(
        process.env.ComSpec ?? 'cmd.exe',
        ['/d', '/s', '/c', [pnpmCommand, ...args.map(quoteShellArg)].join(' ')],
        { cwd: rootDir, stdio: 'inherit' },
      )
    : spawnSync(pnpmCommand, args, { cwd: rootDir, stdio: 'inherit' })
  if (result.error) fail(`${label} failed: ${result.error.message}`)
  if (result.status !== 0) {
    fail(`${label} failed with exit code ${result.status ?? 1}.`)
  }
}

const devEnv = { ...process.env, NODE_ENV: 'development' }

const spawnPnpmDev = (filter) =>
  isWindows
    ? spawn(
        process.env.ComSpec ?? 'cmd.exe',
        ['/d', '/s', '/c', `${pnpmCommand} --filter ${quoteShellArg(filter)} dev`],
        { cwd: rootDir, stdio: 'inherit', env: devEnv },
      )
    : spawn(pnpmCommand, ['--filter', filter, 'dev'], {
        cwd: rootDir,
        stdio: 'inherit',
        env: devEnv,
      })

const checkRuntime = () => {
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 24 || (major === 24 && minor < 19)) {
    fail(`Node.js >= 24.19 is required; found ${process.versions.node}.`)
  }
}

const checkEnvironment = () => {
  const problems = []

  if (!existsSync(apiEnvPath)) {
    problems.push('Missing apps/api/.env (copy apps/api/.env.example and fill its required values).')
  } else {
    const apiEnv = parseEnvFile(apiEnvPath)
    for (const key of ['DATABASE_URL', 'DIRECT_URL', 'ACCESS_TOKEN_SECRET', 'SEED_STAFF_PASSWORD']) {
      if (!apiEnv.get(key) && !process.env[key]) problems.push(`Missing ${key} in apps/api/.env.`)
    }
  }

  const webEnvPath = webEnvPaths.find((candidate) => existsSync(candidate))
  if (!webEnvPath) {
    problems.push('Missing apps/web/.env.local (copy apps/web/.env.example).')
  } else {
    const webEnv = parseEnvFile(webEnvPath)
    for (const key of ['NEXT_PUBLIC_API_URL', 'NEXT_PUBLIC_APP_URL']) {
      if (!webEnv.get(key) && !process.env[key]) {
        problems.push(`Missing ${key} in ${webEnvPath.replace(`${rootDir}/`, '').replace(`${rootDir}\\`, '')}.`)
      }
    }
  }

  if (problems.length > 0) fail(problems.join('\n'))
}

const setup = () => {
  checkRuntime()
  checkEnvironment()
  runPnpm(['--filter', '@seatly/shared', 'build'], 'Build shared contracts')
  runPnpm(['--filter', '@seatly/api', 'db:generate'], 'Generate Prisma client')
  runPnpm(['--filter', '@seatly/api', 'db:migrate:deploy'], 'Apply database migrations')
  runPnpm(['--filter', '@seatly/api', 'db:seed'], 'Seed sample data')
  console.log('\nLocal setup complete. Start the apps with: pnpm local:start')
}

const start = () => {
  checkRuntime()
  checkEnvironment()

  const prerequisites = [
    ['packages/shared/dist/index.js', 'Shared contracts build'],
    ['apps/api/src/generated/prisma/client.ts', 'Prisma client'],
  ].filter(([relativePath]) => !existsSync(join(rootDir, relativePath)))

  if (prerequisites.length > 0) {
    fail(`Missing ${prerequisites.map(([, label]) => label).join(' and ')}. Run "pnpm local:setup" first.`)
  }

  console.log('\nStarting Seatly API (http://localhost:8080) and web (http://localhost:3000).')
  console.log('Press Ctrl+C to stop both processes.\n')

  const processes = [
    { label: 'API', child: spawnPnpmDev('@seatly/api') },
    { label: 'Web', child: spawnPnpmDev('@seatly/web') },
  ]

  let shuttingDown = false

  const shutdown = (exitCode) => {
    if (shuttingDown) return
    shuttingDown = true
    for (const { child } of processes) {
      if (!child.pid || child.exitCode !== null) continue
      if (isWindows) {
        spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
      } else {
        child.kill('SIGTERM')
      }
    }
    process.exit(exitCode)
  }

  for (const { label, child } of processes) {
    child.on('error', (error) => {
      console.error(`Failed to start ${label}: ${error.message}`)
      shutdown(1)
    })
    child.on('exit', (code) => {
      if (shuttingDown) return
      console.error(`${label} exited unexpectedly with code ${code ?? 'unknown'}.`)
      shutdown(code ?? 1)
    })
  }

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))
}

const command = process.argv[2]

if (!command || command === '--help' || command === '-h') {
  console.log('Usage: node scripts/local-setup.mjs <setup|start>')
  console.log('  setup  Build shared contracts, generate Prisma client, apply migrations, seed data')
  console.log('  start  Run the API and web dev servers together')
  process.exit(command ? 0 : 1)
}

if (command === 'setup') {
  setup()
} else if (command === 'start') {
  start()
} else {
  fail(`Unknown command "${command}". Use "setup" or "start".`)
}
