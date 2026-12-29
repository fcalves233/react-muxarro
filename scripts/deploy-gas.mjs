// Uploads google_scripts/ to the Apps Script project and updates the live web app.
// The deployment's description holds the commit, so the live version can be traced to git.
//
// Usage: npm run deploy:gas               check, push and deploy
//        npm run deploy:gas -- --check    only compare with the Apps Script project; changes nothing
//
// Needs .clasp.json, google_scripts/appsscript.json and a login (npx clasp login).
import { exec, execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The web app the site calls. Updating this deployment keeps its /exec address;
// a new deployment would get a new one.
const DEPLOYMENT_ID = 'AKfycbwjxCUyxx3HQzAnHS5F9N3zo61WtNWy80diF1u06O67d1v01OqHKjiEWE1Gdn4MsfJG'

// Vitest fails when Windows starts it from a lower-case drive letter.
const root = dirname(dirname(fileURLToPath(import.meta.url))).replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const source = join(root, 'google_scripts')
const claspBin = join(root, 'node_modules/@google/clasp/build/src/index.js')
const checkOnly = process.argv.includes('--check')

const fail = (message) => {
  console.error(`\n${message}`)
  process.exit(1)
}
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const clasp = (args, cwd = root) => {
  try {
    execFileSync(process.execPath, [claspBin, ...args], { cwd, stdio: 'inherit' })
  } catch {
    fail(`clasp ${args[0]} failed (see above). The live web app was not updated.`)
  }
}

const isScriptFile = (name) => /\.(js|gs|html)$/.test(name) || name === 'appsscript.json'
const readSource = (path) => {
  const text = readFileSync(path, 'utf8')
  return path.endsWith('.json') ? JSON.stringify(JSON.parse(text)) : text.replace(/\r\n/g, '\n').trimEnd()
}

// Downloads the project's current code and lists how it differs from google_scripts/.
function compareWithProject() {
  const { scriptId } = JSON.parse(readFileSync(join(root, '.clasp.json'), 'utf8'))
  const remote = realpathSync.native(mkdtempSync(join(tmpdir(), 'deploy-gas-')))
  writeFileSync(join(remote, '.clasp.json'), JSON.stringify({ scriptId, rootDir: '.' }))
  clasp(['pull'], remote)

  const local = readdirSync(source).filter(isScriptFile)
  const online = readdirSync(remote, { recursive: true }).filter(isScriptFile)
  const differences = [...new Set([...local, ...online])].sort().flatMap((name) => {
    if (!online.includes(name)) return `${name}: only in google_scripts/`
    if (!local.includes(name)) return `${name}: only in the Apps Script project`
    return readSource(join(source, name)) === readSource(join(remote, name)) ? [] : `${name}: different`
  })
  return { remote, differences }
}

if (!existsSync(join(root, '.clasp.json'))) {
  fail('.clasp.json is missing. See "Deploying the backend" in DOCS.md.')
}

if (checkOnly) {
  const { remote, differences } = compareWithProject()
  if (differences.length === 0) {
    rmSync(remote, { recursive: true, force: true })
    console.log('\ngoogle_scripts/ matches the Apps Script project.')
  } else {
    console.log(`\nDifferences:\n  ${differences.join('\n  ')}\n\nThe project's code was downloaded to ${remote}`)
  }
  process.exit(0)
}

if (!existsSync(join(source, 'appsscript.json'))) {
  fail('google_scripts/appsscript.json is missing. See "Deploying the backend" in DOCS.md.')
}

// The live version must be a commit anyone can find on master.
if (git('status', '--porcelain')) fail('There are uncommitted changes. Commit or stash them first.')
git('fetch', '--quiet', 'origin', 'master')
try {
  git('merge-base', '--is-ancestor', 'HEAD', 'origin/master')
} catch {
  fail('This commit is not on origin/master. Merge it first, then deploy from master.')
}
const description = git('log', '-1', '--format=%h %s')

console.log('Running lint and tests...')
const results = await Promise.all(['npm run lint', 'npm test'].map((command) => new Promise((resolve) => {
  exec(command, { cwd: root, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
    resolve({ command, error, output: stdout + stderr })
  })
})))
const failed = results.filter(({ error }) => error)
if (failed.length > 0) {
  failed.forEach(({ output }) => console.error(output))
  fail(`Failed: ${failed.map(({ command }) => command).join(', ')}. Nothing was uploaded.`)
}

// Without --force, clasp skips a push that changes the manifest and still exits with 0.
clasp(['push', '--force'])

// clasp also uploads nothing when the only change is a deleted file, so check before deploying.
const { remote, differences } = compareWithProject()
rmSync(remote, { recursive: true, force: true })
if (differences.length > 0) {
  fail(`The Apps Script project does not match this commit, so it was not deployed:\n  ${differences.join('\n  ')}\n` +
    'If a file is only in the Apps Script project, delete it in the editor and run this again.')
}

clasp(['update-deployment', DEPLOYMENT_ID, '--description', description])
console.log(`\nLive: ${description}`)
