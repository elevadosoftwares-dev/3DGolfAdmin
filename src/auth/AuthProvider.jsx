import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { login as loginRequest } from '@/api/endpoints/auth'
import { REFRESH_TOKEN_KEY } from '@/api/tokenStorage'
import { AuthContext, meQuery } from './authContext'

/**
 * Owns the session lifecycle: restore on start, login, logout, and reacting to
 * session-ending errors reported by the API client.
 * @param {{ children: import('react').ReactNode }} props
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  /** @type {[import('./authContext').AuthStatus, Function]} */
  const [status, setStatus] = useState(() =>
    apiClient.hasStoredSession() ? 'loading' : 'anonymous',
  )
  /** @type {[import('./authContext').EndReason, Function]} */
  const [endReason, setEndReason] = useState(null)
  const [bootError, setBootError] = useState(null)

  // Session-ending errors from any request (SESSION_EXPIRED, ACCOUNT_INACTIVE, failed refresh…).
  useEffect(
    () =>
      apiClient.onSessionEnd((reason) => {
        queryClient.clear()
        setEndReason(reason)
        setStatus('anonymous')
      }),
    [queryClient],
  )

  // Another tab logged out (the shared refresh token was removed).
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === REFRESH_TOKEN_KEY && !event.newValue) {
        apiClient.clearLocalSession()
        queryClient.clear()
        setEndReason('logout')
        setStatus('anonymous')
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [queryClient])

  // Restore the session on start. refreshOnce() is single-flight, so StrictMode's
  // double effect run still sends one refresh.
  useEffect(() => {
    if (status !== 'loading') return
    let cancelled = false
    apiClient
      .restoreSession()
      .then(() => queryClient.fetchQuery(meQuery))
      .then(
        () => {
          if (!cancelled) setStatus('authenticated')
        },
        (error) => {
          if (cancelled || error?.sessionEnded) return // the onSessionEnd listener handles it
          setBootError(error)
          setStatus('error')
        },
      )
    return () => {
      cancelled = true
    }
  }, [status, queryClient])

  const login = useCallback(
    async ({ email, password }) => {
      const data = await loginRequest({ email, password })
      apiClient.setTokens(data)
      queryClient.clear()
      await queryClient.fetchQuery(meQuery)
      setEndReason(null)
      setBootError(null)
      setStatus('authenticated')
    },
    [queryClient],
  )

  const logout = useCallback(async () => {
    await apiClient.logout()
    queryClient.clear()
    setEndReason('logout')
    setStatus('anonymous')
  }, [queryClient])

  const retryBoot = useCallback(() => {
    setBootError(null)
    setStatus(apiClient.hasStoredSession() ? 'loading' : 'anonymous')
  }, [])

  const value = useMemo(
    () => ({ status, endReason, bootError, login, logout, retryBoot }),
    [status, endReason, bootError, login, logout, retryBoot],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
