import { createContext, useContext } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getMe } from '@/api/endpoints/me'
import { queryKeys } from '@/api/queryKeys'

/**
 * - `loading`: restoring the session on app start
 * - `authenticated`: tokens and `/me` loaded
 * - `anonymous`: not logged in
 * - `error`: the session could not be restored (network/server down); tokens are kept
 * @typedef {'loading' | 'authenticated' | 'anonymous' | 'error'} AuthStatus
 */

/**
 * Why the user ended up logged out.
 * @typedef {'session' | 'inactive' | 'logout' | null} EndReason
 */

/**
 * @typedef {object} AuthContextValue
 * @property {AuthStatus} status
 * @property {EndReason} endReason
 * @property {import('@/api/errors').ApiError | null} bootError
 * @property {(credentials: { email: string, password: string }) => Promise<void>} login
 * @property {() => Promise<void>} logout
 * @property {() => void} retryBoot
 */

/** @type {import('react').Context<AuthContextValue | null>} */
export const AuthContext = createContext(null)

/** Query options for the logged-in user. Shared by the provider and `useMe`. */
export const meQuery = {
  queryKey: queryKeys.me,
  queryFn: getMe,
  staleTime: 60_000,
}

/** @returns {AuthContextValue} */
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/**
 * The logged-in user (`GET /me`), or undefined while logged out.
 * @returns {import('@/api/types').Me | undefined}
 */
export function useMe() {
  const { status } = useAuth()
  const { data } = useQuery({ ...meQuery, enabled: status === 'authenticated' })
  return status === 'authenticated' ? data : undefined
}

/**
 * The user's display time zone (`preferences.timezone`), defaulting to UTC.
 * @returns {string}
 */
export function useTimeZone() {
  return useMe()?.preferences?.timezone || 'UTC'
}
