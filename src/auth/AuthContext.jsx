import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { ApiError, callApi, isApiConfigured } from '../api.js'

const SESSION_KEY = 'muxarro.auth.session'
// setTimeout cannot wait longer than this (about 24.8 days).
const MAX_TIMEOUT_MS = 2 ** 31 - 1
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
  // True when the session ended by itself (expiry or a server refusal), so the
  // login page can say why the user was signed out.
  const [sessionExpired, setSessionExpired] = useState(false)

  const endSession = useCallback((expired) => {
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
    setSessionExpired(expired)
  }, [])

  const logout = useCallback(() => endSession(false), [endSession])

  // Sign out when the session expires, even if the tab stays open.
  useEffect(() => {
    if (!session) return undefined
    const remaining = session.expiresAt - Date.now()
    const timer = window.setTimeout(() => endSession(true), Math.min(Math.max(remaining, 0), MAX_TIMEOUT_MS))
    return () => window.clearTimeout(timer)
  }, [session, endSession])

  const authenticate = useCallback(async (action, email, password) => {
    const result = await callApi(action, { email, password })
    const nextSession = { token: result.token, expiresAt: result.expiresAt, user: result.user }
    if (!isValidSession(nextSession)) throw new ApiError('invalid-response')

    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession))
    setSession(nextSession)
    setSessionExpired(false)
    return nextSession
  }, [])

  /** Calls an action that needs the session token; signs out if the server refuses it. */
  const callWithSession = useCallback(async (action, payload = {}) => {
    if (!isValidSession(session)) {
      endSession(true)
      throw new ApiError('session-invalid')
    }

    try {
      return await callApi(action, { ...payload, token: session.token })
    } catch (error) {
      if (error.code === 'session-invalid') endSession(true)
      throw error
    }
  }, [session, endSession])

  const value = useMemo(() => {
    const isAuthenticated = isValidSession(session)
    return {
      isAuthenticated,
      isAdmin: isAuthenticated && session.user.role.toLowerCase() === 'admin',
      isConfigured: isApiConfigured,
      sessionExpired,
      user: session?.user ?? null,
      login: (email, password) => authenticate('login', email, password),
      signup: (email, password) => authenticate('signup', email, password),
      requestAdminAccess: () => callWithSession('requestAdminAccess'),
      cleanupUsers: () => callWithSession('cleanupUsers'),
      getAdminApproval: (approvalToken) => callWithSession('getAdminApproval', { approvalToken }),
      approveAdmin: (approvalToken) => callWithSession('approveAdmin', { approvalToken }),
      broadcast: (subject, body, isTest) => callWithSession('broadcast', { subject, body, isTest }),
      logout,
    }
  }, [session, sessionExpired, authenticate, callWithSession, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
