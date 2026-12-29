import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, HOUR, NEWSLETTER_HEADER } from './harness.js'

let backend
beforeEach(() => {
  backend = createBackend()
  backend.addSheet('NewsletterSubscribers', [NEWSLETTER_HEADER])
})

const subscribe = (email) => backend.post({ action: 'subscribe', email })

describe('subscribe (bug #6)', () => {
  it('rejects an invalid email and queues nothing', () => {
    expect(subscribe('not-an-email')).toMatchObject({ status: 'error', code: 'invalid-email' })
    expect(subscribe(undefined)).toMatchObject({ code: 'invalid-email' })
    expect(backend.pendingSignups()).toEqual([])
    expect(backend.triggers).toEqual([])
  })

  it('queues a valid email and creates one trigger', () => {
    expect(subscribe('  Ana@Example.org ')).toEqual({ status: 'success', message: expect.any(String) })
    const [key] = backend.pendingSignups()
    expect(backend.properties.get(key)).toBe('ana@example.org')
    expect(backend.triggersFor('processSignupBackground')).toHaveLength(1)
  })

  it('collapses duplicates and reuses the waiting trigger', () => {
    subscribe('ana@example.org')
    subscribe('ANA@example.org')
    subscribe('rui@example.org')
    expect(backend.pendingSignups()).toHaveLength(2)
    expect(backend.triggersFor('processSignupBackground')).toHaveLength(1)
  })

  it('answers success for an address already subscribed, without queueing it', () => {
    backend.sheet('NewsletterSubscribers').appendRow(['ana@example.org', 'Subscribed', 't1'])
    expect(subscribe('ana@example.org')).toMatchObject({ status: 'success' })
    expect(backend.pendingSignups()).toEqual([])
  })

  it('caps signups at 30 an hour for the whole site', () => {
    for (let i = 0; i < 30; i++) expect(subscribe(`p${i}@example.org`).status).toBe('success')
    expect(subscribe('p30@example.org')).toMatchObject({ code: 'rate-limited' })

    backend.advance(HOUR)
    expect(subscribe('p30@example.org').status).toBe('success')
  })

  it('does not count duplicates against the cap', () => {
    for (let i = 0; i < 40; i++) subscribe('same@example.org')
    expect(subscribe('other@example.org').status).toBe('success')
  })

  it('answers busy when the lock is taken', () => {
    backend.lock.busy = true
    expect(subscribe('ana@example.org')).toMatchObject({ code: 'busy' })
  })
})

describe('signup job (bug #9)', () => {
  const rows = () => backend.sheet('NewsletterSubscribers').rows.slice(1)

  it('adds queued people, emails them and clears the queue and trigger', () => {
    subscribe('ana@example.org')
    subscribe('rui@example.org')
    backend.run('processSignupBackground')

    expect(rows().map((row) => [row[0], row[1]])).toEqual([['ana@example.org', 'Subscribed'], ['rui@example.org', 'Subscribed']])
    expect(new Set(rows().map((row) => row[2])).size).toBe(2)
    expect(backend.sentEmails.map((mail) => mail.to)).toEqual(['ana@example.org', 'rui@example.org'])
    expect(backend.pendingSignups()).toEqual([])
    expect(backend.triggers).toEqual([])
  })

  it('never adds the same person twice', () => {
    subscribe('ana@example.org')
    backend.run('processSignupBackground')
    // A stale queue entry for someone already in the sheet (for example from an older version).
    backend.properties.set('PENDING_SIGNUP_old_1', 'ana@example.org')
    backend.run('processSignupBackground')

    expect(rows()).toHaveLength(1)
    expect(backend.sentEmails).toHaveLength(1)
  })

  it('resubscribes someone who had unsubscribed, keeping their row', () => {
    backend.sheet('NewsletterSubscribers').appendRow(['ana@example.org', 'Unsubscribed', 'old-token'])
    subscribe('ana@example.org')
    backend.run('processSignupBackground')

    expect(rows()).toEqual([['ana@example.org', 'Subscribed', 'old-token']])
    expect(backend.sentEmails).toHaveLength(1)
  })

  it('keeps signups queued when the email quota is spent and retries in an hour', () => {
    // The backend uses a fixed limit for now; this covers the job with the real quota.
    backend.context.remainingEmailQuota = () => backend.mail.quota
    backend.mail.quota = 1
    subscribe('a@example.org')
    subscribe('b@example.org')
    subscribe('c@example.org')
    backend.run('processSignupBackground')

    expect(rows()).toHaveLength(1)
    expect(backend.pendingSignups()).toHaveLength(2)
    const [retry] = backend.triggersFor('processSignupBackground')
    expect(retry.kind.after).toBe(HOUR)
  })

  it('registers 10 signups per run while the real quota cannot be read', () => {
    for (let i = 0; i < 12; i++) subscribe(`person${i}@example.org`)
    backend.run('processSignupBackground')

    expect(rows()).toHaveLength(10)
    expect(backend.pendingSignups()).toHaveLength(2)
  })

  it('reschedules itself instead of losing the queue when the lock is busy', () => {
    subscribe('ana@example.org')
    backend.lock.busy = true
    backend.run('processSignupBackground')

    expect(rows()).toEqual([])
    expect(backend.pendingSignups()).toHaveLength(1)
    expect(backend.triggersFor('processSignupBackground')).toHaveLength(1)

    backend.lock.busy = false
    backend.run('processSignupBackground')
    expect(rows()).toHaveLength(1)
  })
})
