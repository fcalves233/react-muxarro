#!/usr/bin/env node
/**
 * Checks google_scripts/ the way Apps Script loads it: all files share one
 * global namespace, so a name defined twice silently overrides the other,
 * and a call to a function that no file defines fails only at run time.
 *
 * 1. Fails when a top-level function or const is defined in two places.
 * 2. Joins the files and runs oxlint's no-undef rule on the result, with the
 *    Google services as known globals, then maps lines back to each file.
 *
 * Run with `npm run lint` (or `node scripts/check-apps-script.mjs`).
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const dir = path.join(root, 'google_scripts')
const files = fs.readdirSync(dir).filter((name) => name.endsWith('.js')).sort()

// Services the scripts may use. Add one here when the backend starts using it.
const GOOGLE_GLOBALS = [
  'CacheService', 'ContentService', 'DriveApp', 'GmailApp', 'HtmlService', 'LockService',
  'MailApp', 'PropertiesService', 'ScriptApp', 'SpreadsheetApp', 'Utilities', 'console',
]

const problems = []

// 1. Duplicate top-level names.
const definedIn = new Map()
for (const file of files) {
  const lines = fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/)
  lines.forEach((line, index) => {
    const match = line.match(/^(?:async\s+)?(?:function\s+|const\s+|let\s+|var\s+)([A-Za-z_$][\w$]*)/)
    if (!match) return
    const where = `google_scripts/${file}:${index + 1}`
    if (definedIn.has(match[1])) {
      problems.push(`${where}: '${match[1]}' is also defined at ${definedIn.get(match[1])}`)
    } else {
      definedIn.set(match[1], where)
    }
  })
}

// 2. Undefined names across the joined files.
const offsets = []
let joined = ''
for (const file of files) {
  offsets.push({ file, start: joined === '' ? 1 : joined.split('\n').length })
  joined += fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n').replace(/\n?$/, '\n')
}
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apps-script-check-'))
const joinedPath = path.join(tmpDir, 'all.js')
fs.writeFileSync(joinedPath, joined)
const configPath = path.join(tmpDir, 'oxlintrc.json')
fs.writeFileSync(configPath, JSON.stringify({
  rules: { 'no-undef': 'error' },
  globals: Object.fromEntries(GOOGLE_GLOBALS.map((name) => [name, 'readonly'])),
}))

const oxlint = path.join(root, 'node_modules', 'oxlint', 'bin', 'oxlint')
let output = ''
try {
  output = execFileSync(process.execPath, [oxlint, '-c', configPath, '-A', 'all', '-D', 'no-undef', '-f', 'unix', joinedPath], { encoding: 'utf8', cwd: tmpDir })
} catch (error) {
  output = `${error.stdout ?? ''}`
  if (!output.trim()) throw error
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true })
}

for (const line of output.split(/\r?\n/)) {
  const match = line.match(/:(\d+):(\d+): (.*)$/)
  if (!match) continue
  const lineNumber = Number(match[1])
  const source = [...offsets].reverse().find((entry) => entry.start <= lineNumber)
  problems.push(`google_scripts/${source.file}:${lineNumber - source.start + 1}:${match[2]}: ${match[3]}`)
}

if (problems.length) {
  console.error(`Apps Script check failed:\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(`Apps Script check passed (${files.length} files, ${definedIn.size} top-level names).`)
