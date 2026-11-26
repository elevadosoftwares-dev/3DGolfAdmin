/**
 * The only place that knows where tokens live.
 * - Access token: memory only (lost on reload, restored by a refresh).
 * - Refresh token: localStorage, so a reload can restore the session.
 * To move to httpOnly cookies later, change this module (and the refresh call) only.
 * @module api/tokenStorage
 */

export const REFRESH_TOKEN_KEY = '3dg.admin.refreshToken'

/** @type {string | null} */
let accessToken = null

/**
 * @typedef {object} TokenStorage
 * @property {() => string | null} getAccessToken
 * @property {() => string | null} getRefreshToken
 * @property {(tokens: { accessToken: string, refreshToken?: string }) => void} setTokens
 * @property {() => void} clear
 */

/** @type {TokenStorage} */
export const tokenStorage = {
  getAccessToken() {
    return accessToken
  },

  getRefreshToken() {
    try {
      return window.localStorage.getItem(REFRESH_TOKEN_KEY)
    } catch {
      return null
    }
  },

  setTokens({ accessToken: nextAccess, refreshToken }) {
    accessToken = nextAccess
    if (refreshToken) {
      try {
        window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
      } catch {
        // Storage unavailable (private mode): the session lasts until reload.
      }
    }
  },

  clear() {
    accessToken = null
    try {
      window.localStorage.removeItem(REFRESH_TOKEN_KEY)
    } catch {
      // ignore
    }
  },
}

/**
 * In-memory storage, for tests.
 * @param {{ accessToken?: string | null, refreshToken?: string | null }} [initial]
 * @returns {TokenStorage}
 */
export function createMemoryTokenStorage(initial = {}) {
  let access = initial.accessToken ?? null
  let refresh = initial.refreshToken ?? null
  return {
    getAccessToken: () => access,
    getRefreshToken: () => refresh,
    setTokens({ accessToken: a, refreshToken: r }) {
      access = a
      if (r) refresh = r
    },
    clear() {
      access = null
      refresh = null
    },
  }
}
