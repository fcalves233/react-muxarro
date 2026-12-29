import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = path.dirname(fileURLToPath(import.meta.url))
const stylesheets = fs.readdirSync(root, { recursive: true })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => name.endsWith('.css') && name !== 'index.css')
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8')

describe('design tokens', () => {
  it.each(stylesheets)('%s takes every colour, font and font size from index.css', (name) => {
    const css = read(name).replace(/\/\*[\s\S]*?\*\//g, '')
    const hardCoded = css.match(/#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(|font-size:(?!\s*(var|calc)\()[^;]+|font-family:(?!\s*var\()[^;]+/gi)
    expect(hardCoded).toBeNull()
  })

  it('defines every token the stylesheets use', () => {
    const css = ['index.css', ...stylesheets].map(read).join('\n')
    const defined = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]))
    const used = new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]))
    expect([...used].filter((token) => !defined.has(token))).toEqual([])
  })
})
