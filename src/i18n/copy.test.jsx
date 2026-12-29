import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { copy } from './copy.jsx'

/** Every leaf path in an object, with the type of its value. */
function shape(value, path = '') {
  if (value && typeof value === 'object' && !Array.isArray(value) && !value.$$typeof) {
    return Object.entries(value).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key))
  }
  if (Array.isArray(value)) return [`${path}: array(${value.length})`]
  return [`${path}: ${value?.$$typeof ? 'jsx' : typeof value}`]
}

const read = (relative) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8')
const filesIn = (relative, pattern) => fs.readdirSync(new URL(relative, import.meta.url), { recursive: true })
  .filter((name) => pattern.test(name) && !/\.test\./.test(name))
  .map((name) => read(`${relative}${name.replaceAll('\\', '/')}`))
const codesMatching = (sources, regex) => new Set(sources.flatMap((source) => [...source.matchAll(regex)].map((match) => match[1])))

describe('copy.jsx', () => {
  it('has the same keys, value types and list lengths in pt and en', () => {
    expect(shape(copy.en)).toEqual(shape(copy.pt))
  })

  it('is plain text: no JSX, and every mark is closed', () => {
    for (const language of ['pt', 'en']) {
      expect(shape(copy[language]).filter((entry) => entry.endsWith(': jsx')), language).toEqual([])
      const texts = JSON.stringify(copy[language]).match(/"(?:[^"\\]|\\.)*"/g)
      const open = texts.filter((text) => ['**', '=='].some((mark) => text.split(mark).length % 2 === 0)
        || text.replaceAll('**', '').split('*').length % 2 === 0)
      expect(open, language).toEqual([])
    }
  })

  it('has no empty strings', () => {
    for (const language of ['pt', 'en']) {
      const empty = shape(copy[language]).filter((entry) => entry.endsWith(': string'))
        .map((entry) => entry.split(':')[0])
        .filter((path) => path.split('.').reduce((node, key) => node[key], copy[language]).trim() === '')
      expect(empty, language).toEqual([])
    }
  })
})

describe('error codes', () => {
  const serverCodes = codesMatching(filesIn('../../google_scripts/', /\.js$/), /errorJSON\("([a-z-]+)"/g)
  const clientCodes = codesMatching(filesIn('../', /\.jsx?$/), /new ApiError\('([a-z-]+)'/g)

  it('finds the codes it checks', () => {
    expect(serverCodes.size).toBeGreaterThan(10)
    expect(clientCodes).toContain('network')
  })

  it('translates every code the Apps Script backend or the client can produce', () => {
    for (const language of ['pt', 'en']) {
      const missing = [...serverCodes, ...clientCodes].filter((code) => !copy[language].errors[code])
      expect(missing, `codes missing from copy.${language}.errors`).toEqual([])
    }
  })

  it('has no translations for codes nothing produces', () => {
    // request-failed is the fallback for replies without a code.
    const produced = new Set([...serverCodes, ...clientCodes, 'request-failed'])
    const unused = Object.keys(copy.en.errors).filter((code) => !produced.has(code))
    expect(unused).toEqual([])
  })
})
