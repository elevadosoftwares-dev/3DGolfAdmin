/**
 * A minimal student session for the `/student` pages, kept apart from the admin session:
 * tokens live in sessionStorage (this tab only) and requests carry their own Authorization
 * header with `skipAuth`, so the admin client's tokens and refresh logic are never involved.
 * @module features/student/session
 */
import { http } from '@/api/client'
import { ApiError, ErrorCodes, toApiError } from '@/api/errors'

const KEY = '3dg.student.session'

/** @typedef {{ accessToken: string, refreshToken: string }} StudentTokens */

export const studentSession = {
  /** @returns {StudentTokens | null} */
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    } catch {
      return null
    }
  },
  /** @param {StudentTokens} tokens */
  set(tokens) {
    try {
      sessionStorage.setItem(
        KEY,
        JSON.stringify({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }),
      )
    } catch {
      // Storage blocked: the student will be asked to log in again.
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(KEY)
    } catch {
      // ignore
    }
  },
}

const PUBLIC = { skipAuth: true }
const signedOut = () =>
  new ApiError({ status: 401, code: ErrorCodes.UNAUTHENTICATED, message: 'Please log in.' })

/** @type {Promise<string> | null} */
let refreshing = null

/** Refresh tokens are single use, so parallel requests share one refresh. */
function refresh() {
  const session = studentSession.get()
  if (!session?.refreshToken) return Promise.reject(signedOut())
  refreshing ??= http
    .post('/api/app/auth/refresh', { refreshToken: session.refreshToken }, PUBLIC)
    .then(({ data }) => {
      studentSession.set(data)
      return data.accessToken
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/**
 * Call a student endpoint; refreshes an expired token once, and ends the session if that fails.
 * @param {'get' | 'post' | 'put'} method
 * @param {string} path
 * @param {unknown} [body]
 * @param {{ responseType?: 'blob', raw?: boolean }} [options] `raw` resolves with the whole response
 */
export async function studentRequest(method, path, body, { responseType, raw = false } = {}) {
  const session = studentSession.get()
  if (!session) throw signedOut()
  const call = (token) =>
    http
      .request({
        method,
        url: path,
        data: body,
        ...PUBLIC,
        ...(responseType ? { responseType, timeout: 120_000 } : {}),
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((r) => (raw ? r : r.data))
  try {
    return await call(session.accessToken)
  } catch (error) {
    const apiError = toApiError(error)
    if (apiError.status !== 401) throw apiError
    try {
      return await call(await refresh())
    } catch (retryError) {
      // Only a failed refresh ends the session; other errors (e.g. 409) are passed on.
      const retryApiError = toApiError(retryError)
      if (retryApiError.status === 401) studentSession.clear()
      throw retryApiError
    }
  }
}

/** @param {string} path */
export const studentGet = (path) => studentRequest('get', path)

/**
 * Downloads a file (e.g. a certificate PDF) with the student's token.
 * @param {string} path
 * @returns {Promise<{ blob: Blob, filename: string | null }>}
 */
export const studentDownload = (path) =>
  studentRequest('get', path, undefined, { responseType: 'blob', raw: true }).then((r) => ({
    blob: r.data,
    filename: r.headers['content-disposition'] ?? null,
  }))

/**
 * @param {{ email: string, password: string }} body
 * @returns {Promise<void>}
 */
export async function studentLogin(body) {
  const { data } = await http.post('/api/app/auth/login', body, PUBLIC)
  studentSession.set(data)
}

/** Ends the session on the server too (best effort). */
export async function studentLogout() {
  const session = studentSession.get()
  studentSession.clear()
  if (!session) return
  try {
    await http.post('/api/app/auth/logout', undefined, {
      ...PUBLIC,
      headers: { Authorization: `Bearer ${session.accessToken}` },
    })
  } catch {
    // The token may already have expired; the session is cleared locally either way.
  }
}
