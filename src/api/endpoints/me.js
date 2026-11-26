/**
 * The logged-in user's own account (`/api/admin/me`).
 * @module api/endpoints/me
 */
import { http } from '../client'

/** @returns {Promise<import('../types').Me>} */
export const getMe = () => http.get('/api/admin/me').then((r) => r.data)

/**
 * Send only changed fields.
 * @param {{ firstName?: string, lastName?: string, phone?: string }} body
 * @returns {Promise<import('../types').Me>}
 */
export const updateMe = (body) => http.patch('/api/admin/me', body).then((r) => r.data)

/**
 * @param {{ currentPassword: string, newPassword: string }} body
 * @returns {Promise<import('../types').MessageResponse>}
 */
export const changePassword = (body) =>
  http.post('/api/admin/me/change-password', body).then((r) => r.data)

/**
 * @param {{ newEmail: string, password: string }} body
 * @returns {Promise<import('../types').MessageResponse>}
 */
export const changeEmail = (body) =>
  http.post('/api/admin/me/change-email', body).then((r) => r.data)

/**
 * Send only changed fields. Returns the full preferences.
 * @param {Partial<import('../types').Preferences>} body
 * @returns {Promise<import('../types').Preferences>}
 */
export const updatePreferences = (body) =>
  http.patch('/api/admin/me/preferences', body).then((r) => r.data)

/** @returns {Promise<import('../types').Session[]>} */
export const listSessions = () => http.get('/api/admin/me/sessions').then((r) => r.data)

/**
 * Returns 204 with no body.
 * @param {string} id
 * @returns {Promise<void>}
 */
export const revokeSession = (id) =>
  http.delete(`/api/admin/me/sessions/${encodeURIComponent(id)}`).then(() => undefined)

/** @returns {Promise<import('../types').MessageResponse>} */
export const revokeOtherSessions = () =>
  http.post('/api/admin/me/sessions/revoke-others').then((r) => r.data)

/**
 * Upload a profile photo (PNG, JPEG or WebP, up to 10 MB). Returns the account with a new `avatarUrl`.
 * @param {File} file
 * @returns {Promise<import('../types').Me>}
 */
export function uploadAvatar(file) {
  const form = new FormData()
  form.append('file', file)
  return http.post('/api/admin/me/avatar', form, { timeout: 0 }).then((r) => r.data)
}

/** @returns {Promise<import('../types').Me>} */
export const removeAvatar = () => http.delete('/api/admin/me/avatar').then((r) => r.data)
