import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, USERS_HEADER } from './harness.js'

let backend
beforeEach(() => {
  backend = createBackend()
  backend.addSheet('Users', [USERS_HEADER])
})

describe('signup and login error codes (bug #11)', () => {
  it('rejects a weak password or a bad email', () => {
    expect(backend.post({ action: 'signup', email: 'a@example.org', password: 'short' })).toMatchObject({ code: 'invalid-signup' })
    expect(backend.post({ action: 'signup', email: 'nope', password: 'password123' })).toMatchObject({ code: 'invalid-signup' })
  })

  it('refuses a second account with the same email', () => {
    backend.post({ action: 'signup', email: 'a@example.org', password: 'password123' })
    expect(backend.post({ action: 'signup', email: 'A@example.org', password: 'password123' })).toMatchObject({ code: 'account-exists' })
  })

  it('gives the same code for a wrong password and an unknown email', () => {
    backend.post({ action: 'signup', email: 'a@example.org', password: 'password123' })
    expect(backend.post({ action: 'login', email: 'a@example.org', password: 'wrong-pass' })).toMatchObject({ code: 'invalid-credentials' })
    expect(backend.post({ action: 'login', email: 'b@example.org', password: 'password123' })).toMatchObject({ code: 'invalid-credentials' })
    expect(backend.post({ action: 'login', email: 'a@example.org' })).toMatchObject({ code: 'missing-credentials' })
  })

  it('logs in and returns a session', () => {
    backend.post({ action: 'signup', email: 'a@example.org', password: 'password123' })
    expect(backend.post({ action: 'login', email: 'a@example.org', password: 'password123' })).toMatchObject({
      status: 'success',
      token: expect.any(String),
      expiresAt: backend.now() + 12 * 60 * 60 * 1000,
      user: { email: 'a@example.org', role: 'user' },
    })
  })
})

describe('doPost and doGet', () => {
  it('answers an unknown action, an empty body and bad JSON with codes', () => {
    expect(backend.post({ action: 'nope' })).toMatchObject({ code: 'invalid-request' })
    expect(JSON.parse(backend.context.doPost({}).getContent())).toMatchObject({ code: 'invalid-request' })
    expect(JSON.parse(backend.context.doPost({ postData: { contents: '{' } }).getContent())).toMatchObject({ code: 'server-error' })
  })

  it('every error reply has a code', () => {
    const replies = [
      backend.post({ action: 'subscribe' }),
      backend.post({ action: 'broadcast' }),
      backend.post({ action: 'requestAdminAccess' }),
      backend.post({ action: 'cleanupUsers' }),
      backend.post({ action: 'getAdminApproval' }),
      backend.post({ action: 'approveAdmin' }),
      backend.post({ action: 'login' }),
      backend.post({ action: 'signup' }),
    ]
    for (const reply of replies) expect(reply).toMatchObject({ status: 'error', code: expect.stringMatching(/^[a-z-]+$/) })
  })

  it('an unknown GET is rejected', () => {
    expect(backend.get({})).toContain('Invalid Request')
  })
})
