import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, NEWSLETTER_HEADER } from './harness.js'

let backend
let sheet
beforeEach(() => {
  backend = createBackend()
  sheet = backend.addSheet('NewsletterSubscribers', [NEWSLETTER_HEADER, ['ana@example.org', 'Subscribed', 'tok-ana', true, '', false]])
})

describe('unsubscribe (bug #3)', () => {
  it('unsubscribes by POST and clears the pending flag', () => {
    expect(backend.post({ action: 'unsubscribe', unsubscribeToken: 'tok-ana' })).toMatchObject({ status: 'success' })
    expect(sheet.rows[1].slice(1, 4)).toEqual(['Unsubscribed', 'tok-ana', false])
  })

  it('is idempotent', () => {
    backend.post({ action: 'unsubscribe', unsubscribeToken: 'tok-ana' })
    expect(backend.post({ action: 'unsubscribe', unsubscribeToken: 'tok-ana' })).toMatchObject({ status: 'success' })
  })

  it('rejects an unknown or missing token', () => {
    expect(backend.post({ action: 'unsubscribe', unsubscribeToken: 'nope' })).toMatchObject({ code: 'unsubscribe-invalid' })
    expect(backend.post({ action: 'unsubscribe' })).toMatchObject({ code: 'unsubscribe-invalid' })
    expect(sheet.rows[1][1]).toBe('Subscribed')
  })

  it('an old GET link changes nothing and points to the site page', () => {
    const writesBefore = sheet.writes
    const html = backend.get({ action: 'unsubscribe', token: 'tok-ana' })

    expect(sheet.rows[1][1]).toBe('Subscribed')
    expect(sheet.writes).toBe(writesBefore)
    expect(html).toContain('https://stopmegaresort.org/#/unsubscribe?token=tok-ana')
    expect(html).toContain("target='_top'")
  })
})
