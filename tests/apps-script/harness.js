/**
 * Runs the Apps Script backend (google_scripts/*.js) in Node with in-memory
 * fakes of the Google services it uses.
 *
 * Apps Script loads every file into one global namespace; this does the same
 * with a single vm context, so functions and top-level consts are shared
 * across files exactly as in production.
 *
 * The fakes copy the documented behaviour that the code depends on (for
 * example getProperty returns null when missing, getValues returns copies).
 * They are not Google: quotas, real sheet cell types, the web app redirect and
 * real email delivery still need the manual checks in the PR description.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import vm from 'node:vm'

const SCRIPTS_DIR = new URL('../../google_scripts/', import.meta.url)
const SCRIPT_FILES = fs.readdirSync(SCRIPTS_DIR).filter((name) => name.endsWith('.js')).sort()

export const NEWSLETTER_HEADER = ['Email', 'Status', 'Token', 'Pending', 'Last Sent', 'TestEnabled']
export const USERS_HEADER = ['Email', 'Password Hash', 'Role', 'Session Token Hash', 'Session Expires At']
export const HOUR = 60 * 60 * 1000

class FakeRange {
  constructor(sheet, row, column, numRows, numColumns) {
    Object.assign(this, { sheet, row, column, numRows, numColumns })
  }

  cells(fn) {
    for (let r = 0; r < this.numRows; r++) {
      for (let c = 0; c < this.numColumns; c++) fn(this.row - 1 + r, this.column - 1 + c, r, c)
    }
  }

  getValues() {
    const out = Array.from({ length: this.numRows }, () => Array(this.numColumns).fill(''))
    this.cells((r, c, i, j) => { out[i][j] = this.sheet.cell(r, c) })
    return out
  }

  getValue() { return this.getValues()[0][0] }

  setValues(values) {
    if (values.length !== this.numRows || values.some((row) => row.length !== this.numColumns)) {
      throw new Error(`setValues: expected ${this.numRows}x${this.numColumns} values`)
    }
    this.cells((r, c, i, j) => this.sheet.setCell(r, c, values[i][j]))
    return this
  }

  setValue(value) {
    this.cells((r, c) => this.sheet.setCell(r, c, value))
    return this
  }

  clearContent() { return this.setValue('') }
}

export class FakeSheet {
  constructor(name, rows = []) {
    this.name = name
    this.rows = rows.map((row) => [...row])
    this.writes = 0
  }

  cell(r, c) { return this.rows[r]?.[c] ?? '' }

  setCell(r, c, value) {
    // Apps Script turns a string starting with "=" into a formula.
    if (typeof value === 'string' && value.startsWith('=')) throw new Error('FakeSheet: formula written')
    while (this.rows.length <= r) this.rows.push([])
    this.rows[r][c] = value
    this.writes++
  }

  getLastRow() { return this.rows.length }

  getDataRange() {
    const width = Math.max(1, ...this.rows.map((row) => row.length))
    return new FakeRange(this, 1, 1, Math.max(1, this.rows.length), width)
  }

  getRange(row, column, numRows = 1, numColumns = 1) {
    return new FakeRange(this, row, column, numRows, numColumns)
  }

  appendRow(values) { this.rows.push([...values]); this.writes++ }

  deleteRow(row) { this.rows.splice(row - 1, 1); this.writes++ }
}

class FakeTrigger {
  constructor(handler, kind) {
    this.handler = handler
    this.kind = kind
  }

  getHandlerFunction() { return this.handler }
}

/**
 * Creates a fresh backend. Options:
 *   now: start time in ms; quota: emails left today.
 * Returns helpers to call doPost/doGet and to inspect the fakes.
 */
export function createBackend({ now = Date.UTC(2026, 11, 24, 10), quota = 100 } = {}) {
  const clock = { now }
  const sheets = new Map()
  const properties = new Map()
  const cache = new Map()
  const triggers = []
  const sentEmails = []
  const logs = []
  const lock = { busy: false, held: false }
  const mail = { quota }
  let uuid = 0

  const spreadsheet = {
    getSheetByName: (name) => sheets.get(name) ?? null,
    insertSheet: (name) => {
      const sheet = new FakeSheet(name)
      sheets.set(name, sheet)
      return sheet
    },
  }

  const triggerBuilder = (handler) => {
    const settings = {}
    const builder = {
      timeBased: () => builder,
      after: (ms) => { settings.after = ms; return builder },
      everyDays: (days) => { settings.everyDays = days; return builder },
      atHour: (hour) => { settings.atHour = hour; return builder },
      create: () => {
        const trigger = new FakeTrigger(handler, settings)
        triggers.push(trigger)
        return trigger
      },
    }
    return builder
  }

  class FakeDate extends Date {
    constructor(...args) {
      if (args.length === 0) super(clock.now)
      else super(...args)
    }

    static now() { return clock.now }
  }

  const textOutput = (content) => {
    const output = { content, mimeType: null, getContent: () => content, setMimeType: (type) => { output.mimeType = type; return output } }
    return output
  }

  const globals = {
    // The context has its own built-ins; only the clock is replaced.
    Date: FakeDate,
    console: {
      log: (...args) => logs.push(['log', ...args]),
      info: (...args) => logs.push(['info', ...args]),
      warn: (...args) => logs.push(['warn', ...args]),
      error: (...args) => logs.push(['error', ...args]),
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => spreadsheet, flush: () => {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => (properties.has(key) ? properties.get(key) : null),
        setProperty: (key, value) => {
          const text = String(value)
          if (text.length > 9 * 1024) throw new Error('Script Property value over 9 KB')
          properties.set(key, text)
        },
        deleteProperty: (key) => { properties.delete(key) },
        getKeys: () => [...properties.keys()],
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (key) => {
          const entry = cache.get(key)
          return entry && entry.expiresAt > clock.now ? entry.value : null
        },
        put: (key, value, seconds) => { cache.set(key, { value: String(value), expiresAt: clock.now + seconds * 1000 }) },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => {
          if (lock.busy || lock.held) return false
          lock.held = true
          return true
        },
        releaseLock: () => { lock.held = false },
      }),
    },
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      newTrigger: triggerBuilder,
      deleteTrigger: (trigger) => {
        const index = triggers.indexOf(trigger)
        if (index >= 0) triggers.splice(index, 1)
      },
    },
    GmailApp: {
      sendEmail: (to, subject, body, options = {}) => {
        if (mail.quota <= 0) throw new Error('Service invoked too many times for one day: email.')
        mail.quota--
        sentEmails.push({ to, subject, body, htmlBody: options.htmlBody ?? '' })
      },
    },
    MailApp: { getRemainingDailyQuota: () => mail.quota },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' },
      getUuid: () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, '0')}`,
      // Apps Script returns signed bytes (-128..127).
      computeDigest: (algorithm, text) => [...crypto.createHash(algorithm).update(String(text), 'utf8').digest()]
        .map((byte) => (byte > 127 ? byte - 256 : byte)),
      // Byte arrays in, signed bytes out (the overload the backend uses).
      computeHmacSha256Signature: (value, key) => [...new Int8Array(
        crypto.createHmac('sha256', Buffer.from(key)).update(Buffer.from(value)).digest(),
      )],
      base64Encode: (bytes) => Buffer.from(bytes).toString('base64'),
    },
    ContentService: {
      createTextOutput: textOutput,
      MimeType: { JSON: 'application/json', JAVASCRIPT: 'application/javascript' },
    },
    HtmlService: { createHtmlOutput: (html) => ({ getContent: () => html }) },
    DriveApp: { getFileById: () => { throw new Error('DriveApp is not faked') } },
  }

  const context = vm.createContext(globals)
  for (const file of SCRIPT_FILES) {
    vm.runInContext(fs.readFileSync(new URL(file, SCRIPTS_DIR), 'utf8'), context, { filename: `google_scripts/${file}` })
  }

  const backend = {
    context,
    sheets,
    properties,
    triggers,
    sentEmails,
    logs,
    lock,
    mail,
    /** The Apps Script global with this name (a function or a top-level const). */
    global: (name) => vm.runInContext(name, context),
    advance: (ms) => { clock.now += ms },
    /** Moves to the same time tomorrow; the daily email quota is reset. */
    nextDay: () => { clock.now += 24 * HOUR; mail.quota = quota },
    now: () => clock.now,

    addSheet(name, rows) {
      const sheet = new FakeSheet(name, rows)
      sheets.set(name, sheet)
      return sheet
    },
    sheet: (name) => sheets.get(name),

    /** doPost with a JSON body; returns the parsed reply. */
    post(payload) {
      const output = context.doPost({ postData: { contents: JSON.stringify(payload) } })
      return JSON.parse(output.getContent())
    },

    /** doGet with query parameters; returns the HTML or text body. */
    get(parameter) {
      return context.doGet({ parameter }).getContent()
    },

    /** Runs a script function by name, as a trigger would. */
    run(name) {
      return context[name]()
    },

    triggersFor: (handler) => triggers.filter((trigger) => trigger.handler === handler),
    pendingSignups: () => [...properties.keys()].filter((key) => key.startsWith('PENDING_SIGNUP_')),

    /** Creates an account through the real signup action; returns its session token. */
    signUp(email, { role = 'user', password = 'password123' } = {}) {
      if (!sheets.has('Users')) backend.addSheet('Users', [USERS_HEADER])
      const reply = backend.post({ action: 'signup', email, password })
      if (reply.status !== 'success') throw new Error(`signUp failed: ${JSON.stringify(reply)}`)
      if (role !== 'user') {
        const users = sheets.get('Users')
        const row = users.rows.findIndex((r) => r[0] === email.toLowerCase())
        users.rows[row][2] = role
      }
      return reply.token
    },

    /** Logs in through the real login action; returns the new session token. */
    logIn(email, password = 'password123') {
      const reply = backend.post({ action: 'login', email, password })
      if (reply.status !== 'success') throw new Error(`logIn failed: ${JSON.stringify(reply)}`)
      return reply.token
    },

    roleOf(email) {
      return sheets.get('Users').rows.find((row) => row[0] === email)?.[2]
    },
  }

  return backend
}

/** Newsletter rows for the sheet: [email, status, token, pending, lastSent, testEnabled]. */
export function subscriberRows(count, { status = 'Subscribed', test = () => false, prefix = 'person' } = {}) {
  return Array.from({ length: count }, (_, i) => [`${prefix}${i + 1}@example.org`, status, `token-${prefix}-${i + 1}`, false, '', test(i)])
}
