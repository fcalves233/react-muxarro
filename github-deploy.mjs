import { spawnSync } from 'node:child_process'
import { cp, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const sourceRoot = path.dirname(fileURLToPath(import.meta.url))
const destinationRoot = path.resolve(sourceRoot, '..', 'muxarro-live')
const deploymentRemote = 'https://github.com/juntospelomuxarro/muxarro-live.git'
const configPath = path.join(sourceRoot, 'vite.config.js')
const distPath = path.join(sourceRoot, 'dist')
const dryRun = process.argv.includes('--dry-run')
const unexpectedArgs = process.argv.slice(2).filter((argument) => argument !== '--dry-run')

function runBuild() {
  const command = process.platform === 'win32' ? 'npm.cmd run build' : 'npm run build'
  const result = spawnSync(command, { cwd: sourceRoot, shell: true, stdio: 'inherit' })

  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`Build failed with exit code ${result.status}`)
}

function runGit(arguments_, { capture = false, allowedExitCodes = [0] } = {}) {
  const result = spawnSync('git', ['-C', destinationRoot, ...arguments_], {
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  })

  if (result.error) throw result.error
  if (!allowedExitCodes.includes(result.status)) {
    const details = result.stderr?.trim()
    throw new Error(`git ${arguments_.join(' ')} failed with exit code ${result.status}${details ? `: ${details}` : ''}`)
  }

  return { status: result.status, output: result.stdout?.trim() ?? '' }
}

function verifyDestinationRepo() {
  const repoRoot = runGit(['rev-parse', '--show-toplevel'], { capture: true }).output
  const normalize = (value) => {
    const resolved = path.resolve(value)
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }

  if (normalize(repoRoot) !== normalize(destinationRoot)) {
    throw new Error(`Expected a Git repository at ${destinationRoot}, found ${repoRoot}`)
  }

  const status = runGit(['status', '--porcelain', '--untracked-files=all'], { capture: true }).output
  if (status) {
    throw new Error('The muxarro-live repository has uncommitted changes. Commit or stash them before deploying.')
  }
}

const errors = []
let originalConfigBytes
let configWasChanged = false

try {
  if (unexpectedArgs.length) {
    throw new Error(`Unsupported argument: ${unexpectedArgs[0]}. The only supported option is --dry-run.`)
  }

  originalConfigBytes = await readFile(configPath)
  const originalConfig = originalConfigBytes.toString('utf8')
  const basePattern = /^([\t ]*base[\t ]*:[\t ]*)['"][^'"\r\n]*['"]([\t ]*,?[\t ]*(?:\/\/[^\r\n]*)?)[\t ]*$/gm
  const baseMatches = [...originalConfig.matchAll(basePattern)]

  if (baseMatches.length !== 1) {
    throw new Error('Expected exactly one quoted base setting in vite.config.js; no files were deployed.')
  }

  if (!dryRun) verifyDestinationRepo()

  const deployConfig = originalConfig.replace(basePattern, (_match, prefix, suffix) => `${prefix}'/muxarro-live/'${suffix}`)
  configWasChanged = true
  await writeFile(configPath, deployConfig, 'utf8')

  console.log('Building with base /muxarro-live/')
  runBuild()

  if (dryRun) {
    console.log('Dry run complete. The muxarro-live repository was not changed.')
  } else {
    const entries = await readdir(distPath)
    if (entries.length === 0) throw new Error('The dist folder is empty; refusing to deploy.')

    for (const entry of entries) {
      await cp(path.join(distPath, entry), path.join(destinationRoot, entry), { recursive: true, force: true })
    }

    runGit(['add', '--all', '--'])
    const staged = runGit(['diff', '--cached', '--quiet'], { allowedExitCodes: [0, 1] })

    if (staged.status === 0) {
      console.log('The build matches the current deployment; nothing to commit or push.')
    } else {
      runGit(['commit', '-m', 'Deploy Muxarro site'])
      runGit(['push', deploymentRemote, 'HEAD:main'])
      console.log('Deployment committed and pushed.')
    }
  }
} catch (error) {
  errors.push(error)
} finally {
  if (configWasChanged && originalConfigBytes) {
    try {
      await writeFile(configPath, originalConfigBytes)
      console.log('Restored vite.config.js')
      console.log('Rebuilding with the original Vite base')
      runBuild()
    } catch (error) {
      errors.push(error)
    }
  }
}

if (errors.length) {
  for (const error of errors) console.error(error)
  process.exitCode = 1
}