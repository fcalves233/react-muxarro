import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/**
 * Vite plugin: lets GitHub Pages serve a BrowserRouter app.
 *
 * Pages has no rewrite rules. It answers /learn-more with learn-more.html, so
 * each page gets a copy of index.html (status 200). Any other address gets
 * 404.html, also a copy, and the router shows the home page.
 */
export function githubPages(pagePaths) {
  let outDir
  return {
    name: 'github-pages',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      for (const name of [...pagePaths, '404']) {
        const target = join(outDir, `${name}.html`)
        mkdirSync(dirname(target), { recursive: true })
        copyFileSync(join(outDir, 'index.html'), target)
      }
    },
  }
}
