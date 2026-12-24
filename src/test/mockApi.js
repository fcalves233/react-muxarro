import { vi } from 'vitest'

/**
 * Stubs fetch with a fake Apps Script API.
 * `handlers` maps an action name to (payload) => reply object.
 * Returns `calls`, the list of payloads sent, in order.
 *
 *   const api = mockApi({ subscribe: () => ({ status: 'success' }) })
 *   ...
 *   expect(api.calls).toEqual([{ action: 'subscribe', email: 'a@b.pt' }])
 */
export function mockApi(handlers) {
  const calls = []
  const requests = []
  vi.stubGlobal('fetch', vi.fn(async (url, init) => {
    requests.push(init)
    const payload = JSON.parse(init.body)
    calls.push(payload)
    const handler = handlers[payload.action]
    if (!handler) throw new Error(`mockApi: no handler for action "${payload.action}"`)
    const reply = await handler(payload)
    return new Response(JSON.stringify(reply), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))
  return { calls, requests }
}

export const apiError = (code) => ({ status: 'error', code, message: `mock ${code}` })

export const SESSION_KEY = 'muxarro.auth.session'

/** Stores a session in localStorage, as a previous login would have. */
export function storeSession({ role = 'admin', expiresInMs = 60 * 60 * 1000, token = 'session-token' } = {}) {
  const session = { token, expiresAt: Date.now() + expiresInMs, user: { email: `${role}@example.org`, role } }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}
