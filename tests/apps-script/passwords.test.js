import crypto from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, USERS_HEADER } from './harness.js'

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex')
const FORMAT = /^pbkdf2\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/
const EMAIL = 'old@example.org'
const PASSWORD = 'palavra-passe-é-longa'

let backend
let users
beforeEach(() => {
  backend = createBackend()
  users = backend.addSheet('Users', [USERS_HEADER])
})

const addLegacyUser = (email = EMAIL, password = PASSWORD, role = 'user') => users.appendRow([email, sha256(password), role, '', ''])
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

  it.each(['', 'pbkdf2$x$salt$hash', 'pbkdf2$0$salt$hash', 'pbkdf2$1$salt'])('refuses the malformed hash %j', (stored) => {
    users.appendRow([EMAIL, stored, 'user', '', ''])
    expect(login()).toMatchObject({ code: 'invalid-credentials' })
  })
})

describe('accounts created before salting', () => {
  it('can log in before the migration', () => {
    addLegacyUser()
    expect(login()).toMatchObject({ status: 'success' })
    expect(login(EMAIL, 'wrong-pass')).toMatchObject({ code: 'invalid-credentials' })
  })

  it('keep their password, role and session after the migration', () => {
    addLegacyUser(EMAIL, PASSWORD, 'admin')
    login()
    const before = [...users.rows[1]]
    backend.run('migratePasswordHashes')

    expect(users.rows[1][1]).toMatch(FORMAT)
    expect(users.rows[1].toSpliced(1, 1)).toEqual(before.toSpliced(1, 1))
    expect(login()).toMatchObject({ status: 'success', user: { email: EMAIL, role: 'admin' } })
    expect(login(EMAIL, 'wrong-pass')).toMatchObject({ code: 'invalid-credentials' })
    // The old hash itself must not work as a password.
    expect(login(EMAIL, sha256(PASSWORD))).toMatchObject({ code: 'invalid-credentials' })
  })

  it('are converted once: a second run changes nothing', () => {
    addLegacyUser()
    backend.signUp('new@example.org')
    backend.run('migratePasswordHashes')
    const after = structuredClone(users.rows)
    backend.run('migratePasswordHashes')
    expect(users.rows).toEqual(after)
  })
})

describe('rows that move while a password is being hashed', () => {
  it('login starts the session on the right account', () => {
    addLegacyUser('first@example.org')
    addLegacyUser()
    addLegacyUser('admin@example.org', 'other-password', 'admin')
    beforeNextLock(() => users.deleteRow(2))

    expect(login()).toMatchObject({ status: 'success', user: { email: EMAIL, role: 'user' } })
    expect(users.rows.map((row) => [row[0], Boolean(row[3])]).slice(1)).toEqual([[EMAIL, true], ['admin@example.org', false]])
  })

  it('login fails when the account was removed', () => {
    addLegacyUser()
    beforeNextLock(() => users.deleteRow(2))
    expect(login()).toMatchObject({ code: 'invalid-credentials' })
  })

  it('the migration leaves moved rows for the next run', () => {
    addLegacyUser('first@example.org')
    addLegacyUser()
    addLegacyUser('last@example.org', 'other-password')
    beforeNextLock(() => users.deleteRow(2))

    backend.run('migratePasswordHashes')
    backend.run('migratePasswordHashes')
    expect(users.rows).toHaveLength(3)
    for (const row of users.rows.slice(1)) expect(row[1]).toMatch(FORMAT)
    expect(login()).toMatchObject({ status: 'success' })
    expect(login('last@example.org', 'other-password')).toMatchObject({ status: 'success' })
  })
})

it('login replies busy, with no session, when the lock is taken', () => {
  addLegacyUser()
  backend.lock.busy = true
  expect(login()).toMatchObject({ code: 'busy' })
  expect(users.rows[1][3]).toBe('')
})
