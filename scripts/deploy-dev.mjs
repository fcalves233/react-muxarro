// Builds the current working tree and force-pushes the output to the dev Pages repo.
// Usage: npm run deploy:dev
// Env overrides for the build go in .env.staging.local (e.g. a test VITE_NEWSLETTER_SCRIPT_URL).
// DEV_REPO overrides the target repo URL.
import { execSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DEV_REPO = process.env.DEV_REPO ?? 'https://github.com/fcalves233/muxarro-dev.git'
const DIST = 'dist'

const run = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts })
const read = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim()

const branch = read('git rev-parse --abbrev-ref HEAD')
const commit = read('git rev-parse --short HEAD')
const dirty = read('git status --porcelain') ? ' (with uncommitted changes)' : ''

// The dev site lives under /muxarro-dev/; the router reads the same base.
run('npx vite build --mode staging --base=/muxarro-dev/')

// Keep the dev copy out of search engines: index.html, 404.html and one file per page.
for (const name of readdirSync(DIST, { recursive: true }).filter((file) => file.endsWith('.html'))) {
  const path = join(DIST, name)
  writeFileSync(
    path,
    readFileSync(path, 'utf8').replace('<head>', '<head>\n    <meta name="robots" content="noindex, nofollow" />'),
  )
}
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
