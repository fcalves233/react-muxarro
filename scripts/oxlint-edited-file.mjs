// Claude Code PostToolUse hook (.claude/settings.json): runs oxlint on the file
// that was just edited. Problems go to stderr with exit code 2, which Claude
// Code shows to Claude so it can fix them straight away.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const oxlint = join(root, 'node_modules', 'oxlint', 'bin', 'oxlint')

let input = {}
try {
  input = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

const filePath = input.tool_input?.file_path
if (!filePath || !/\.(js|jsx|mjs|cjs)$/.test(filePath) || !existsSync(filePath) || !existsSync(oxlint)) process.exit(0)

const file = relative(root, resolve(filePath))
if (file.startsWith('..') || file.startsWith('node_modules')) process.exit(0)

const result = spawnSync(process.execPath, [oxlint, '--deny-warnings', file], { cwd: root, encoding: 'utf8' })
if (result.status !== 0) {
  process.stderr.write(`oxlint found problems in ${file}:\n${result.stdout}${result.stderr}`)
  process.exit(2)
}
