// Builds the current working tree and force-pushes the output to the dev Pages repo.
// Usage: npm run deploy:dev
// Env overrides for the build go in .env.staging.local (e.g. a test VITE_NEWSLETTER_SCRIPT_URL).
// DEV_REPO overrides the target repo URL.
import { execSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DEV_REPO = process.env.DEV_REPO ?? 'https://github.com/fcalves233/muxarro-dev.git'
const DIST = 'dist'

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts })
const read = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim()

const branch = read('git rev-parse --abbrev-ref HEAD')
const commit = read('git rev-parse --short HEAD')
const dirty = read('git status --porcelain') ? ' (with uncommitted changes)' : ''

// Relative base so the site works under /muxarro-dev/ (HashRouter handles routing).
run('npx vite build --mode staging --base=./')

// Keep the dev copy out of search engines.
const indexPath = join(DIST, 'index.html')
writeFileSync(
  indexPath,
  readFileSync(indexPath, 'utf8').replace('<head>', '<head>\n    <meta name="robots" content="noindex, nofollow" />'),
)
writeFileSync(join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n')
rmSync(join(DIST, 'sitemap.xml'), { force: true })
rmSync(join(DIST, 'CNAME'), { force: true })

// Serve files as-is, without Jekyll processing.
writeFileSync(join(DIST, '.nojekyll'), '')

// Publish dist as a fresh single-commit repo.
const message = `Deploy ${branch}@${commit}${dirty}`
rmSync(join(DIST, '.git'), { recursive: true, force: true })
run('git init -q -b master', { cwd: DIST })
run('git config core.autocrlf false', { cwd: DIST })
run('git add -A', { cwd: DIST })
run(`git commit -q -m "${message}"`, { cwd: DIST })
run(`git push -f "${DEV_REPO}" master`, { cwd: DIST })

console.log(`\n${message} -> ${DEV_REPO}`)
console.log('Live in about a minute at https://fcalves233.github.io/muxarro-dev/')
