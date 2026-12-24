import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { ApiError, callApi, isApiConfigured } from '../api.js'

const SESSION_KEY = 'muxarro.auth.session'
const AuthContext = createContext(null)

function isValidSession(session) {
  return typeof session?.token === 'string'
    && Number.isFinite(session.expiresAt)
    && session.expiresAt > Date.now()
    && typeof session.user?.email === 'string'
    && typeof session.user?.role === 'string'
}

function readSession() {
  try {
    const storedSession = localStorage.getItem(SESSION_KEY)
    if (!storedSession) return null

    const session = JSON.parse(storedSession)
    if (isValidSession(session)) return session

    localStorage.removeItem(SESSION_KEY)
    return null
  } catch (error) {
    console.error('Unable to restore the saved authentication session.', error)
    localStorage.removeItem(SESSION_KEY)
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession)

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
  }, [])

  const authenticate = useCallback(async (action, email, password) => {
    const result = await callApi(action, { email, password })
    const nextSession = { token: result.token, expiresAt: result.expiresAt, user: result.user }
    if (!isValidSession(nextSession)) throw new ApiError('invalid-response')

    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession))
    setSession(nextSession)
    return nextSession
  }, [])

  /** Calls an action that needs the session token. */
  const callWithSession = useCallback(async (action, payload = {}) => {
    if (!session?.token || session.expiresAt <= Date.now()) throw new ApiError('session-invalid')
    return callApi(action, { ...payload, token: session.token })
  }, [session])

  const value = useMemo(() => {
    const isAuthenticated = Boolean(session?.token)
    return {
      isAuthenticated,
      isAdmin: isAuthenticated && session.user.role.toLowerCase() === 'admin',
      isConfigured: isApiConfigured,
      user: session?.user ?? null,
      login: (email, password) => authenticate('login', email, password),
      signup: (email, password) => authenticate('signup', email, password),
      requestAdminAccess: () => callWithSession('requestAdminAccess'),
      cleanupUsers: () => callWithSession('cleanupUsers'),
      broadcast: (subject, body, isTest) => callWithSession('broadcast', { subject, body, isTest }),
      logout,
    }
  }, [session, authenticate, callWithSession, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
