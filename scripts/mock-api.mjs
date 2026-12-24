/**
 * A fake Apps Script API for running the site locally without touching the
 * real sheet or sending email. Used by `npm run dev:mock`.
 *
 * Special inputs trigger the error paths:
 *   subscribe       email containing "limit"   -> rate-limited
 *   unsubscribe     token "bad"                -> unsubscribe-invalid
 *   broadcast       subject "busy"             -> broadcast-active
 *   login/signup    email starting with "admin" -> admin role
 *   login           password "wrong"           -> invalid-credentials
 */
import http from 'node:http'

const HOUR = 60 * 60 * 1000
const error = (code) => ({ status: 'error', code, message: `mock ${code}` })
const session = (email) => ({
  status: 'success',
  token: `mock-token-${email}`,
  expiresAt: Date.now() + 12 * HOUR,
  user: { email, role: email.startsWith('admin') ? 'admin' : 'user' },
})

const handlers = {
  subscribe: ({ email = '' }) => (email.includes('limit') ? error('rate-limited') : { status: 'success' }),
  unsubscribe: ({ unsubscribeToken }) => (unsubscribeToken === 'bad' ? error('unsubscribe-invalid') : { status: 'success' }),
  broadcast: ({ subject, isTest }) => (subject === 'busy'
    ? error('broadcast-active')
    : { status: 'success', sent: isTest ? 2 : 90, recipients: isTest ? 2 : 240 }),
  login: ({ email = '', password }) => (password === 'wrong' ? error('invalid-credentials') : session(email)),
  signup: ({ email = '' }) => session(email),
  requestAdminAccess: () => ({ status: 'success' }),
  cleanupUsers: () => ({ status: 'success', deletedCount: 3, preservedCount: 5 }),
  getAdminApproval: () => ({ status: 'success', email: 'volunteer@example.org', expiresAt: Date.now() + 20 * HOUR }),
  approveAdmin: () => ({ status: 'success', email: 'volunteer@example.org' }),
}

export function startMockApi(port = 5199) {
  const server = http.createServer((request, response) => {
    const reply = (body) => {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
      response.end(JSON.stringify(body))
    }
    if (request.method !== 'POST') return reply(error('invalid-request'))
    let raw = ''
    request.on('data', (chunk) => { raw += chunk })
    request.on('end', () => {
      let payload = {}
      try { payload = JSON.parse(raw || '{}') } catch { return reply(error('server-error')) }
      const handler = handlers[payload.action]
      console.log(`[mock-api] ${payload.action}`)
      reply(handler ? handler(payload) : error('invalid-request'))
    })
  })
  return new Promise((resolve) => server.listen(port, () => resolve(server)))
}
