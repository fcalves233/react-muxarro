import { beforeEach, describe, expect, it } from 'vitest'
import { createBackend, HOUR } from './harness.js'

let backend
let adminToken
let userToken
beforeEach(() => {
  backend = createBackend()
  adminToken = backend.signUp('admin@example.org', { role: 'admin' })
  userToken = backend.signUp('volunteer@example.org')
})

const request = (token = userToken) => backend.post({ action: 'requestAdminAccess', token })
const approvalTokenFromEmail = () => {
  const mail = backend.sentEmails.at(-1)
  const match = mail.htmlBody.match(/#\/admin\/approve\?token=([\w-]+)/)
  return match[1]
}

describe('admin access requests (bug #7)', () => {
  it('needs a live session and refuses admins', () => {
    expect(request('made-up')).toMatchObject({ code: 'session-invalid' })
    expect(request(adminToken)).toMatchObject({ code: 'already-admin' })
    expect(backend.sentEmails).toEqual([])
  })

  it('emails the admins a link to the site approval page, not a GET action', () => {
    expect(request()).toMatchObject({ status: 'success' })
    const [mail] = backend.sentEmails
    expect(mail.to).toBe('admin@example.org')
    expect(mail.htmlBody).toContain('https://stopmegaresort.org/#/admin/approve?token=')
    expect(mail.body).toContain('https://stopmegaresort.org/#/admin/approve?token=')
    expect(mail.htmlBody + mail.body).not.toContain('action=approveAdmin')
  })

  it('allows one request per user per 24 hours', () => {
    request()
    expect(request()).toMatchObject({ code: 'request-pending' })
    expect(backend.sentEmails).toHaveLength(1)

    backend.advance(24 * HOUR)
    userToken = backend.logIn('volunteer@example.org')
    expect(request()).toMatchObject({ status: 'success' })
    expect(backend.sentEmails).toHaveLength(2)
  })

  it('does not start the cooldown when the email fails', () => {
    backend.mail.quota = 0
    expect(request()).toMatchObject({ code: 'server-error' })
    backend.mail.quota = 10
    expect(request()).toMatchObject({ status: 'success' })
  })
})

describe('admin approval (bug #2)', () => {
  let approvalToken
  beforeEach(() => {
    request()
    approvalToken = approvalTokenFromEmail()
  })

  it('an old GET link changes nothing and points to the site page', () => {
    const html = backend.get({ action: 'approveAdmin', token: approvalToken })
    expect(backend.roleOf('volunteer@example.org')).toBe('user')
    expect(html).toContain(`https://stopmegaresort.org/#/admin/approve?token=${approvalToken}`)
  })

  it('shows the request only to an admin', () => {
    expect(backend.post({ action: 'getAdminApproval', approvalToken, token: userToken })).toMatchObject({ code: 'not-admin' })
    expect(backend.post({ action: 'getAdminApproval', approvalToken, token: adminToken }))
      .toMatchObject({ status: 'success', email: 'volunteer@example.org' })
  })

  it('refuses approval without an admin session', () => {
    expect(backend.post({ action: 'approveAdmin', approvalToken })).toMatchObject({ code: 'session-invalid' })
    expect(backend.post({ action: 'approveAdmin', approvalToken, token: userToken })).toMatchObject({ code: 'not-admin' })
    expect(backend.roleOf('volunteer@example.org')).toBe('user')
  })

  it('grants the role once, then the link is used up', () => {
    expect(backend.post({ action: 'approveAdmin', approvalToken, token: adminToken }))
      .toMatchObject({ status: 'success', email: 'volunteer@example.org' })
    expect(backend.roleOf('volunteer@example.org')).toBe('admin')
    expect(backend.post({ action: 'approveAdmin', approvalToken, token: adminToken })).toMatchObject({ code: 'approval-invalid' })
  })

  it('refuses an expired link', () => {
    backend.advance(25 * HOUR)
    adminToken = backend.logIn('admin@example.org')
    expect(backend.post({ action: 'approveAdmin', approvalToken, token: adminToken })).toMatchObject({ code: 'approval-expired' })
    expect(backend.roleOf('volunteer@example.org')).toBe('user')
  })
})

describe('user cleanup', () => {
  it('needs an admin', () => {
    expect(backend.post({ action: 'cleanupUsers', token: userToken })).toMatchObject({ code: 'not-admin' })
  })
})
