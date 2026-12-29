import crypto from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, USERS_HEADER } from './harness.js'

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex')
const FORMAT = /^pbkdf2\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/
const EMAIL = 'user@example.org'
const PASSWORD = 'palavra-passe-é-longa'

let backend
let users
beforeEach(() => {
  backend = createBackend()
  users = backend.addSheet('Users', [USERS_HEADER])
})

/** Signs up an account, then clears its session. */
function addUser(email = EMAIL, password = PASSWORD, role = 'user') {
  backend.signUp(email, { password, role })
  users.rows.at(-1).splice(3, 2, '', '')
}
const login = (email = EMAIL, password = PASSWORD) => backend.post({ action: 'login', email, password })

/** Runs `action` once, just before the backend next takes the script lock. */
function beforeNextLock(action) {
  const service = backend.context.LockService
  const original = service.getScriptLock
  service.getScriptLock = () => {
    service.getScriptLock = original
    action()
    return original()
  }
}

describe('password hashes', () => {
  it('stores standard PBKDF2 over the SHA-256 of the password', () => {
    backend.signUp('a@example.org', { password: PASSWORD })
    const stored = users.rows[1][1]
    expect(stored).toMatch(FORMAT)
    const [, rounds, salt, hash] = stored.split('$')
    expect(Number(rounds)).toBeGreaterThanOrEqual(10000)
    expect(hash).toBe(crypto.pbkdf2Sync(sha256(PASSWORD), salt, Number(rounds), 32, 'sha256').toString('hex'))
  })

  it('gives equal passwords different hashes', () => {
    backend.signUp('a@example.org')
    backend.signUp('b@example.org')
    expect(users.rows[1][1]).not.toBe(users.rows[2][1])
  })

  it('checks a hash with its own round count, not the current one', () => {
    const hash = crypto.pbkdf2Sync(sha256(PASSWORD), 'salt', 7, 32, 'sha256').toString('hex')
    users.appendRow([EMAIL, `pbkdf2$7$salt$${hash}`, 'user', '', ''])
    expect(login()).toMatchObject({ status: 'success' })
    expect(login(EMAIL, 'wrong-pass')).toMatchObject({ code: 'invalid-credentials' })
  })

  it('refuses a plain SHA-256 hash, the format used before salting', () => {
    users.appendRow([EMAIL, sha256(PASSWORD), 'user', '', ''])
    expect(login()).toMatchObject({ code: 'invalid-credentials' })
  })

  it.each(['', 'pbkdf2$x$salt$hash', 'pbkdf2$0$salt$hash', 'pbkdf2$1$salt'])('refuses the malformed hash %j', (stored) => {
    users.appendRow([EMAIL, stored, 'user', '', ''])
    expect(login()).toMatchObject({ code: 'invalid-credentials' })
  })
})

describe('rows that move while a password is being hashed', () => {
  it('login starts the session on the right account', () => {
    addUser('first@example.org')
    addUser()
    addUser('admin@example.org', 'other-password', 'admin')
    beforeNextLock(() => users.deleteRow(2))

    expect(login()).toMatchObject({ status: 'success', user: { email: EMAIL, role: 'user' } })
    expect(users.rows.map((row) => [row[0], Boolean(row[3])]).slice(1)).toEqual([[EMAIL, true], ['admin@example.org', false]])
  })

  it('login fails when the account was removed', () => {
    addUser()
    beforeNextLock(() => users.deleteRow(2))
    expect(login()).toMatchObject({ code: 'invalid-credentials' })
  })
})

it('login replies busy, with no session, when the lock is taken', () => {
  addUser()
  backend.lock.busy = true
  expect(login()).toMatchObject({ code: 'busy' })
  expect(users.rows[1][3]).toBe('')
})
