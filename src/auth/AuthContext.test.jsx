import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { copy } from '../i18n/copy.jsx'
import { apiError, mockApi, SESSION_KEY, storeSession } from '../test/mockApi.js'
import { renderApp } from '../test/renderApp.jsx'

const pt = copy.pt
const loginHeading = () => screen.getByRole('heading', { level: 1, name: pt.authPages.login.heading })

describe('session handling (bug #10)', () => {
  it('drops a stored session that has already expired', () => {
    storeSession({ expiresInMs: -1000 })
    const app = renderApp('/account')
    expect(app.path()).toBe('/login')
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('signs the user out when the session expires while the tab is open', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    storeSession({ expiresInMs: 5000 })
    const app = renderApp('/account')
    expect(screen.getByRole('heading', { level: 1, name: pt.authPages.account.heading })).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(5001) })

    expect(app.path()).toBe('/login')
    expect(loginHeading()).toBeInTheDocument()
    expect(screen.getByText(pt.errors['session-invalid'])).toBeInTheDocument()
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('signs the user out when the server answers session-invalid', async () => {
    storeSession({ role: 'user' })
    mockApi({ requestAdminAccess: () => apiError('session-invalid') })
    const app = renderApp('/account')

    await userEvent.click(screen.getByRole('button', { name: pt.authPages.requestAdmin }))

    expect(await screen.findByText(pt.errors['session-invalid'])).toBeInTheDocument()
    // The message can show just before the new route is recorded.
    await waitFor(() => expect(app.path()).toBe('/login'))
  })

  it('keeps the session for other errors and shows them translated', async () => {
    storeSession({ role: 'user' })
    mockApi({ requestAdminAccess: () => apiError('request-pending') })
    const app = renderApp('/account')

    await userEvent.click(screen.getByRole('button', { name: pt.authPages.requestAdmin }))

    expect(await screen.findByText(pt.errors['request-pending'])).toBeInTheDocument()
    expect(app.path()).toBe('/account')
  })

  it('shows translated login errors instead of the server message', async () => {
    mockApi({ login: () => apiError('invalid-credentials') })
    renderApp('/login')

    await userEvent.type(screen.getByLabelText(pt.authPages.emailLabel), 'a@example.org')
    await userEvent.type(screen.getByLabelText(pt.authPages.passwordLabel), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: pt.authPages.login.submit }))

    expect(await screen.findByRole('alert')).toHaveTextContent(pt.errors['invalid-credentials'])
    expect(screen.queryByText('mock invalid-credentials')).not.toBeInTheDocument()
  })
})

describe('admin approval page (bug #2)', () => {
  const adminLogin = () => ({
    status: 'success',
    token: 'admin-token',
    expiresAt: Date.now() + 3600_000,
    user: { email: 'admin@example.org', role: 'admin' },
  })
  const approval = () => ({ status: 'success', email: 'volunteer@example.org', expiresAt: Date.now() + 20 * 3600_000 })

  it('sends a logged-out admin to login and back to the link with its token', async () => {
    const api = mockApi({
      login: adminLogin,
      getAdminApproval: approval,
      approveAdmin: () => ({ status: 'success', email: 'volunteer@example.org' }),
    })
    const app = renderApp('/admin/approve?token=xyz')
    expect(app.path()).toBe('/login')

    await userEvent.type(screen.getByLabelText(pt.authPages.emailLabel), 'admin@example.org')
    await userEvent.type(screen.getByLabelText(pt.authPages.passwordLabel), 'password123')
    await userEvent.click(screen.getByRole('button', { name: pt.authPages.login.submit }))

    expect(await screen.findByText('volunteer@example.org')).toBeInTheDocument()
    await waitFor(() => expect(app.path()).toBe('/admin/approve?token=xyz'))

    await userEvent.click(screen.getByRole('button', { name: pt.adminApproval.approve }))

    expect(await screen.findByText(pt.adminApproval.approved('volunteer@example.org'))).toBeInTheDocument()
    expect(api.calls.map((call) => call.action)).toEqual(['login', 'getAdminApproval', 'approveAdmin'])
    expect(api.calls[2]).toEqual({ action: 'approveAdmin', approvalToken: 'xyz', token: 'admin-token' })
  })

  it('only reads the request when the page opens', async () => {
    storeSession({ role: 'admin' })
    const api = mockApi({ getAdminApproval: approval })
    renderApp('/admin/approve?token=xyz')

    expect(await screen.findByText('volunteer@example.org')).toBeInTheDocument()
    expect(api.calls.map((call) => call.action)).toEqual(['getAdminApproval'])
  })

  it('does not open for a non-admin', () => {
    storeSession({ role: 'user' })
    const api = mockApi({})
    const app = renderApp('/admin/approve?token=xyz')

    expect(app.path()).toBe('/account')
    expect(api.calls).toEqual([])
  })

  it('shows an expired link as a translated error with no approve button', async () => {
    storeSession({ role: 'admin' })
    mockApi({ getAdminApproval: () => apiError('approval-expired') })
    renderApp('/admin/approve?token=old')

    expect(await screen.findByText(pt.errors['approval-expired'])).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: pt.adminApproval.approve })).not.toBeInTheDocument()
  })
})
