import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, NEWSLETTER_HEADER, subscriberRows } from './harness.js'

let backend
let adminToken
beforeEach(() => {
  backend = createBackend()
  adminToken = backend.signUp('admin@example.org', { role: 'admin' })
})

const subscribers = (rows) => backend.addSheet('NewsletterSubscribers', [NEWSLETTER_HEADER, ...rows])
const broadcast = (fields = {}) => backend.post({ action: 'broadcast', token: adminToken, subject: 'Notícias', body: '<p>Olá</p>', isTest: false, ...fields })

describe('broadcast access', () => {
  beforeEach(() => subscribers(subscriberRows(3)))

  it('needs a live session', () => {
    expect(broadcast({ token: undefined })).toMatchObject({ code: 'session-invalid' })
    expect(broadcast({ token: 'made-up' })).toMatchObject({ code: 'session-invalid' })
    backend.advance(13 * 60 * 60 * 1000)
    expect(broadcast()).toMatchObject({ code: 'session-invalid' })
    expect(backend.sentEmails).toEqual([])
  })

  it('needs an admin', () => {
    const userToken = backend.signUp('user@example.org')
    expect(broadcast({ token: userToken })).toMatchObject({ code: 'not-admin' })
    expect(backend.sentEmails).toEqual([])
  })

  it('needs a subject and a body', () => {
    expect(broadcast({ subject: '  ' })).toMatchObject({ code: 'missing-fields' })
    expect(broadcast({ body: undefined })).toMatchObject({ code: 'missing-fields' })
  })

  it('rejects an email too long for one sheet cell', () => {
    expect(broadcast({ body: 'x'.repeat(46000) })).toMatchObject({ code: 'body-too-large' })
    expect(broadcast({ subject: 's'.repeat(201) })).toMatchObject({ code: 'body-too-large' })
  })
})

describe('broadcast sending', () => {
  it('sends to every subscribed row and links to the site unsubscribe page', () => {
    subscribers([...subscriberRows(2), ['gone@example.org', 'Unsubscribed', 'tok-gone', false, '', false]])

    expect(broadcast()).toMatchObject({ status: 'success', sent: 2, recipients: 2 })
    expect(backend.sentEmails.map((mail) => mail.to)).toEqual(['person1@example.org', 'person2@example.org'])
    const [first] = backend.sentEmails
    expect(first.subject).toBe('Notícias')
    expect(first.htmlBody).toContain('https://stopmegaresort.org/#/unsubscribe?token=token-person-1')
    expect(first.htmlBody).not.toContain('action=unsubscribe')
  })

  it('sends a test broadcast (isTest: true) only to test rows (bug #4)', () => {
    subscribers(subscriberRows(4, { test: (i) => i === 2 }))
    expect(broadcast({ isTest: true, subject: 'Contestação' })).toMatchObject({ sent: 1, recipients: 1 })
    expect(backend.sentEmails.map((mail) => mail.to)).toEqual(['person3@example.org'])
  })

  it('ignores a subject that contains "test" and anything but a boolean true', () => {
    subscribers(subscriberRows(3, { test: (i) => i === 0 }))
    expect(broadcast({ subject: 'Contestação', isTest: 'true' })).toMatchObject({ recipients: 3 })
  })

  it('refuses when nobody matches', () => {
    subscribers(subscriberRows(2))
    expect(broadcast({ isTest: true })).toMatchObject({ code: 'no-recipients' })
    expect(backend.properties.get('BROADCAST_ACTIVE')).not.toBe('true')
  })
})

describe('broadcast and the daily email quota', () => {
  it('sends only what the quota allows and still resumes tomorrow', () => {
    subscribers(subscriberRows(50))
    // The backend uses a fixed limit for now; these tests cover the jobs with the real quota.
    backend.context.remainingEmailQuota = () => backend.mail.quota
    backend.mail.quota = 10

    expect(broadcast()).toMatchObject({ status: 'success', sent: 10, recipients: 50 })
    expect(backend.triggersFor('processBroadcastBatch')).toHaveLength(1)

    backend.nextDay()
    expect(backend.run('processBroadcastBatch')).toBe(40)
    expect(new Set(backend.sentEmails.map((mail) => mail.to)).size).toBe(50)
    expect(backend.properties.get('BROADCAST_ACTIVE')).toBe('false')
  })

  it('sends 10 per run while the real quota cannot be read', () => {
    subscribers(subscriberRows(15))

    expect(broadcast()).toMatchObject({ status: 'success', sent: 10, recipients: 15 })
    backend.nextDay()
    expect(backend.run('processBroadcastBatch')).toBe(5)
  })

  it('keeps the daily trigger if the first batch fails', () => {
    subscribers(subscriberRows(5))
    backend.context.GmailApp.sendEmail = () => { throw new Error('Gmail is down') }

    expect(broadcast()).toMatchObject({ code: 'server-error' })
    expect(backend.triggersFor('processBroadcastBatch')).toHaveLength(1)
  })
})

describe('long broadcasts (bug #8)', () => {
  beforeEach(() => {
    // The backend uses a fixed limit for now; these tests cover the jobs with the real quota.
    backend.context.remainingEmailQuota = () => backend.mail.quota
    subscribers(subscriberRows(200))
  })

  it('sends 90 a day from the daily trigger and then finishes', () => {
    expect(broadcast()).toMatchObject({ sent: 90, recipients: 200 })
    expect(backend.properties.get('BROADCAST_ACTIVE')).toBe('true')
    expect(backend.triggersFor('processBroadcastBatch')).toHaveLength(1)

    expect((backend.nextDay(), backend.run('processBroadcastBatch'))).toBe(90)
    expect((backend.nextDay(), backend.run('processBroadcastBatch'))).toBe(20)

    expect(new Set(backend.sentEmails.map((mail) => mail.to)).size).toBe(200)
    expect(backend.properties.get('BROADCAST_ACTIVE')).toBe('false')
    expect(backend.triggersFor('processBroadcastBatch')).toEqual([])
    expect(backend.sheet('Broadcast').getRange(1, 1).getValue()).toBe('')
  })

  it('refuses a second broadcast while the first is still sending, and keeps the first', () => {
    broadcast({ subject: 'Primeira' })
    expect(broadcast({ subject: 'Segunda' })).toMatchObject({ code: 'broadcast-active' })

    backend.nextDay()
    backend.run('processBroadcastBatch')
    backend.nextDay()
    backend.run('processBroadcastBatch')
    expect(new Set(backend.sentEmails.map((mail) => mail.subject))).toEqual(new Set(['Primeira']))
    expect(backend.sentEmails).toHaveLength(200)

    // Two days later the 12-hour session has expired; log in again.
    adminToken = backend.logIn('admin@example.org')
    expect(broadcast({ subject: 'Segunda' })).toMatchObject({ status: 'success' })
  })

  it('stores a body over 9 KB in the Broadcast sheet, not in Script Properties', () => {
    const body = `<p>${'Texto longo. '.repeat(2000)}</p>`
    expect(body.length).toBeGreaterThan(9 * 1024)

    expect(broadcast({ body })).toMatchObject({ status: 'success' })
    expect(backend.properties.has('BROADCAST_BODY')).toBe(false)
    expect(JSON.parse(backend.sheet('Broadcast').getRange(1, 1).getValue()).body).toBe(body)

    backend.nextDay()
    backend.run('processBroadcastBatch')
    expect(backend.sentEmails.at(-1).htmlBody).toContain('Texto longo.')
  })

  it('finishes a broadcast started before the deploy from the old Script Properties', () => {
    backend.properties.set('BROADCAST_ACTIVE', 'true')
    backend.properties.set('LAST_PROCESSED_ROW', '1')
    backend.properties.set('BROADCAST_SUBJECT', 'Antiga')
    backend.properties.set('BROADCAST_BODY', '<p>Antiga</p>')
    backend.sheet('NewsletterSubscribers').rows.slice(1).forEach((row) => { row[3] = true })

    expect((backend.nextDay(), backend.run('processBroadcastBatch'))).toBe(90)
    expect(backend.sentEmails[0].subject).toBe('Antiga')
  })
})
