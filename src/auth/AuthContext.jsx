import { createContext, useContext, useState } from 'react'

const SESSION_KEY = 'muxarro.auth.session'
const authApiUrl = import.meta.env.VITE_NEWSLETTER_SCRIPT_URL?.trim()
const AuthContext = createContext(null)

function readSession() {
  try {
    const storedSession = localStorage.getItem(SESSION_KEY)
    if (!storedSession) return null

    const session = JSON.parse(storedSession)
    if (
      typeof session?.token === 'string'
      && Number.isFinite(session.expiresAt)
      && session.expiresAt > Date.now()
      && typeof session.user?.email === 'string'
      && typeof session.user?.role === 'string'
    ) {
      return session
    }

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

  async function authenticate(action, email, password) {
    if (!authApiUrl) throw new Error('not-configured')

    const response = await fetch(authApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, email, password }),
    })

    let result
    try {
      result = await response.json()
    } catch (error) {
      throw new Error('invalid-response', { cause: error })
    }

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Authentication failed.')
    }

    if (
      typeof result.token !== 'string'
      || !Number.isFinite(result.expiresAt)
      || result.expiresAt <= Date.now()
      || typeof result.user?.email !== 'string'
      || typeof result.user?.role !== 'string'
    ) {
      throw new Error('invalid-response')
    }

    const nextSession = { token: result.token, expiresAt: result.expiresAt, user: result.user }
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession))
    setSession(nextSession)
    return nextSession
  }

  function login(email, password) {
    return authenticate('login', email, password)
  }

  function signup(email, password) {
    return authenticate('signup', email, password)
  }

  async function requestAdminAccess() {
    if (!authApiUrl) throw new Error('not-configured')
    if (!session?.token || session.expiresAt <= Date.now()) {
      throw new Error('session-expired')
    }

    const response = await fetch(authApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'requestAdminAccess', token: session.token }),
    })

    let result
    try {
      result = await response.json()
    } catch (error) {
      throw new Error('invalid-response', { cause: error })
    }

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Could not request administrator access.')
    }
  }

  async function cleanupUsers() {
    if (!authApiUrl) throw new Error('not-configured')
    if (!session?.token || session.expiresAt <= Date.now()) {
      throw new Error('session-expired')
    }

    const response = await fetch(authApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'cleanupUsers', token: session.token }),
    })

    let result
    try {
      result = await response.json()
    } catch (error) {
      throw new Error('invalid-response', { cause: error })
    }

    if (!response.ok || result.status !== 'success') {
      throw new Error(result.message || 'Could not clean up users.')
    }

    return result
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY)
    setSession(null)
  }

  return (
    <AuthContext.Provider value={{
      isAuthenticated: Boolean(session?.token),
      isConfigured: Boolean(authApiUrl),
      token: session?.token ?? null,
      user: session?.user ?? null,
      login,
      signup,
      requestAdminAccess,
      cleanupUsers,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider.')
  return context
}
