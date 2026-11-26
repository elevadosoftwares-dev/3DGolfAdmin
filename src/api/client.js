/**
 * The single HTTP client. Every API request goes through here.
 *
 * Token refresh:
 * - A request failing with `401 TOKEN_EXPIRED` triggers ONE refresh, then is replayed once.
 * - Requests failing while a refresh is running wait for that same refresh (single in-flight
 *   promise). Refresh tokens are single use, so two parallel refreshes would end the session.
 * - Across browser tabs, refreshes are serialised with the Web Locks API, and each tab reads
 *   the latest refresh token from storage inside the lock.
 * - Session-ending errors clear the tokens and notify `onSessionEnd` listeners.
 * @module api/client
 */
import axios from 'axios'
import { ApiError, ErrorCodes, sessionEndReason, toApiError } from './errors'
import { tokenStorage as defaultStorage } from './tokenStorage'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
)

const REFRESH_PATH = '/api/admin/auth/refresh'
const LOGOUT_PATH = '/api/admin/auth/logout'
const REFRESH_LOCK = '3dg-admin-token-refresh'

/** @typedef {'session' | 'inactive'} SessionEndReason */

/**
 * File downloads (`responseType: 'blob'`) get error bodies as a Blob too; parse the
 * JSON error back so the usual error handling sees the code and message.
 * @param {any} rawError
 */
export async function readBlobError(rawError) {
  const data = rawError?.response?.data
  if (typeof Blob === 'undefined' || !(data instanceof Blob)) return
  try {
    rawError.response.data = JSON.parse(await data.text())
  } catch {
    // Not JSON: leave it, and it is reported as an unknown error.
  }
}

/**
 * Extra per-request options understood by the client (set on the axios request config).
 * @typedef {object} ClientRequestOptions
 * @property {boolean} [skipAuth] Public endpoint: no Authorization header, no refresh, no logout.
 * @property {boolean} [silentSessionEnd] Clear tokens on session errors but do not notify listeners.
 */

/**
 * @param {object} [options]
 * @param {string} [options.baseURL]
 * @param {import('./tokenStorage').TokenStorage} [options.storage]
 * @param {import('axios').AxiosAdapter} [options.adapter] for tests
 * @param {{ request: Function } | null} [options.locks] Web Locks API; null disables it
 */
export function createApiClient({
  baseURL = API_BASE_URL,
  storage = defaultStorage,
  adapter,
  locks = typeof navigator !== 'undefined' ? navigator.locks : undefined,
} = {}) {
  const common = { baseURL, timeout: 30_000, ...(adapter ? { adapter } : {}) }
  const http = axios.create(common)
  // Refresh calls bypass the interceptors below.
  const refreshHttp = axios.create(common)

  /** @type {Set<(reason: SessionEndReason) => void>} */
  const listeners = new Set()
  /** @type {Promise<string> | null} */
  let refreshPromise = null

  /** @param {SessionEndReason} reason */
  function endSession(reason, { notify = true } = {}) {
    storage.clear()
    if (notify) listeners.forEach((listener) => listener(reason))
  }

  async function performRefresh() {
    const run = async () => {
      const refreshToken = storage.getRefreshToken()
      if (!refreshToken) {
        throw new ApiError({
          status: 401,
          code: ErrorCodes.UNAUTHENTICATED,
          message: 'You are not signed in.',
        })
      }
      try {
        const { data } = await refreshHttp.post(REFRESH_PATH, { refreshToken })
        storage.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken })
        return data.accessToken
      } catch (error) {
        throw toApiError(error)
      }
    }
    return locks?.request ? locks.request(REFRESH_LOCK, run) : run()
  }

  /**
   * Refresh the token pair. Concurrent callers share one request.
   * @returns {Promise<string>} the new access token
   */
  function refreshOnce() {
    if (!refreshPromise) {
      refreshPromise = performRefresh().finally(() => {
        refreshPromise = null
      })
    }
    return refreshPromise
  }

  /**
   * End the session (and tell listeners) if a failed refresh means the session is over.
   * Network errors keep the tokens so the user can retry.
   * @param {ApiError} error
   * @param {boolean} notify
   */
  function handleRefreshFailure(error, notify) {
    const reason = sessionEndReason(error) ?? (error.status === 401 ? 'session' : null)
    if (reason) {
      endSession(reason, { notify })
      error.sessionEnded = true
    }
    return error
  }

  http.interceptors.request.use((config) => {
    if (!config.skipAuth) {
      const token = storage.getAccessToken()
      config._sentToken = token
      if (token) config.headers.Authorization = `Bearer ${token}`
    }
    return config
  })

  http.interceptors.response.use(undefined, async (rawError) => {
    const config = rawError?.config ?? {}
    await readBlobError(rawError)
    const error = toApiError(rawError)
    if (config.skipAuth) throw error
    const notify = !config.silentSessionEnd

    if (error.status === 401 && error.code === ErrorCodes.TOKEN_EXPIRED && !config._retried) {
      config._retried = true
      const current = storage.getAccessToken()
      // If another request already refreshed while this one was in flight, just replay it.
      if (!current || current === config._sentToken) {
        try {
          await refreshOnce()
        } catch (refreshError) {
          throw handleRefreshFailure(toApiError(refreshError), notify)
        }
      }
      return http(config)
    }

    const reason = sessionEndReason(error)
    if (reason) {
      endSession(reason, { notify })
      error.sessionEnded = true
    }
    throw error
  })

  return {
    http,

    refreshOnce,

    /**
     * Restore a session on app start: refresh using the stored refresh token.
     * Ends the session (notifying listeners) if the token is no longer valid.
     * @returns {Promise<void>}
     */
    async restoreSession() {
      try {
        await refreshOnce()
      } catch (error) {
        throw handleRefreshFailure(toApiError(error), true)
      }
    },

    /** @returns {boolean} */
    hasStoredSession() {
      return Boolean(storage.getRefreshToken())
    },

    /** @param {{ accessToken: string, refreshToken: string }} tokens */
    setTokens(tokens) {
      storage.setTokens(tokens)
    },

    /**
     * Log out on the server, then clear tokens even if the call fails.
     * @returns {Promise<void>}
     */
    async logout() {
      try {
        if (storage.getAccessToken() || storage.getRefreshToken()) {
          await http.post(LOGOUT_PATH, null, { silentSessionEnd: true })
        }
      } catch {
        // The tokens are cleared regardless.
      } finally {
        storage.clear()
      }
    },

    /** Clear tokens without calling the API (e.g. another tab logged out). */
    clearLocalSession() {
      storage.clear()
    },

    /**
     * Subscribe to session-ending errors.
     * @param {(reason: SessionEndReason) => void} listener
     * @returns {() => void} unsubscribe
     */
    onSessionEnd(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** @typedef {ReturnType<typeof createApiClient>} ApiClient */

/** The app-wide client. */
export const apiClient = createApiClient()

/** Shorthand for the axios instance used by the endpoint modules. */
export const http = apiClient.http
