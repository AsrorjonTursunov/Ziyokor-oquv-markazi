import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi } from '../services/authApi.js'
import { UNAUTHORIZED_EVENT } from '../services/http.js'

const AuthContext = createContext(null)

/**
 * Admin session state. The session itself lives in an httpOnly cookie that
 * JavaScript cannot read; this context only mirrors what /api/auth/me reports.
 * status: 'loading' | 'authenticated' | 'anonymous'
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', admin: null, notice: '' })

  useEffect(() => {
    const controller = new AbortController()
    authApi
      .me({ signal: controller.signal })
      .then((admin) => setState({ status: 'authenticated', admin, notice: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'anonymous', admin: null, notice: error.response ? '' : 'Server bilan aloqa yo‘q.' })
      })
    return () => controller.abort()
  }, [])

  // Any admin request answered with 401: the session expired or was revoked.
  useEffect(() => {
    const onUnauthorized = (event) => {
      const code = event.detail?.code
      const notice = code === 'SESSION_EXPIRED' || code === 'SESSION_REVOKED' ? event.detail.error : 'Sessiya tugadi. Qayta kiring.'
      setState((s) => (s.status === 'authenticated' ? { status: 'anonymous', admin: null, notice } : s))
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [])

  const login = useCallback(async (username, password) => {
    const admin = await authApi.login(username, password)
    setState({ status: 'authenticated', admin, notice: '' })
    return admin
  }, [])

  /** Ends the session on the server first; throws (and stays logged in) if that fails. */
  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch (error) {
      // 401 means the session was already gone: that is a successful logout.
      if (error.response?.status !== 401) throw error
    }
    setState({ status: 'anonymous', admin: null, notice: '' })
  }, [])

  /** After the profile is saved: show the new name and login everywhere. */
  const updateAdmin = useCallback((admin) => {
    setState((s) => (s.status === 'authenticated' ? { ...s, admin: { ...s.admin, ...admin } } : s))
  }, [])

  const value = useMemo(() => ({ ...state, login, logout, updateAdmin }), [state, login, logout, updateAdmin])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
