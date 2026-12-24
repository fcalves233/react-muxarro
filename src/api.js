const apiUrl = import.meta.env.VITE_NEWSLETTER_SCRIPT_URL?.trim()

export const isApiConfigured = Boolean(apiUrl)

/** An API failure. `code` is a key of `copy[language].errors`. */
export class ApiError extends Error {
  constructor(code, message, options) {
    super(message || code, options)
    this.name = 'ApiError'
    this.code = code
  }
}

/**
 * POSTs one action to the Apps Script web app and returns its JSON reply.
 * A `text/plain` body keeps the request "simple" (no CORS preflight), and the
 * reply is readable after Apps Script's redirect, so no `no-cors` is needed.
 */
export async function callApi(action, payload = {}) {
  if (!apiUrl) throw new ApiError('not-configured')

  let response
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, action }),
    })
  } catch (error) {
    throw new ApiError('network', undefined, { cause: error })
  }

  let result
  try {
    result = await response.json()
  } catch (error) {
    throw new ApiError('invalid-response', undefined, { cause: error })
  }

  if (!response.ok || result?.status !== 'success') {
    throw new ApiError(result?.code || 'request-failed', result?.message)
  }

  return result
}
