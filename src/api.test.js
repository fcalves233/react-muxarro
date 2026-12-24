import { describe, expect, it, vi } from 'vitest'
import { ApiError, callApi } from './api.js'
import { apiError, mockApi } from './test/mockApi.js'

describe('callApi', () => {
  it('POSTs the action as text/plain JSON without no-cors and returns the reply', async () => {
    const api = mockApi({ subscribe: () => ({ status: 'success', message: 'ok' }) })

    await expect(callApi('subscribe', { email: 'a@example.org' })).resolves.toEqual({ status: 'success', message: 'ok' })

    expect(api.calls).toEqual([{ action: 'subscribe', email: 'a@example.org' }])
    const [request] = api.requests
    expect(request.method).toBe('POST')
    expect(request.headers['Content-Type']).toMatch(/^text\/plain/)
    // no-cors would hide the server's reply (bug #5).
    expect(request.mode).toBeUndefined()
  })

  it('does not let the payload override the action', async () => {
    const api = mockApi({ subscribe: () => ({ status: 'success' }) })
    await callApi('subscribe', { action: 'broadcast' })
    expect(api.calls[0].action).toBe('subscribe')
  })

  it('throws an ApiError with the server code', async () => {
    mockApi({ subscribe: () => apiError('rate-limited') })
    await expect(callApi('subscribe')).rejects.toMatchObject({ name: 'ApiError', code: 'rate-limited' })
  })

  it('uses request-failed when an error reply has no code (old backend)', async () => {
    mockApi({ subscribe: () => ({ status: 'error', message: 'Email is required' }) })
    await expect(callApi('subscribe')).rejects.toMatchObject({ code: 'request-failed' })
  })

  it('maps a failed fetch to network', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(callApi('subscribe')).rejects.toMatchObject({ code: 'network' })
  })

  it('maps a reply that is not JSON to invalid-response', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>quota</html>', { status: 200 })))
    await expect(callApi('subscribe')).rejects.toMatchObject({ code: 'invalid-response' })
  })

  it('ApiError keeps the server message for logs', () => {
    const error = new ApiError('busy', 'Signup is busy.')
    expect(error.code).toBe('busy')
    expect(error.message).toBe('Signup is busy.')
  })
})
