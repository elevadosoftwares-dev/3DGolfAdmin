/**
 * User management (`/api/admin/users`).
 * @module api/endpoints/users
 */
import { http } from '../client'

/**
 * @typedef {object} UserListParams
 * @property {string} [q]
 * @property {import('../types').RoleName} [role]
 * @property {import('../types').UserStatus} [status]
 * @property {'newest' | 'oldest' | 'name' | 'lastLogin'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {UserListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').User>>}
 */
export const listUsers = (params) => http.get('/api/admin/users', { params }).then((r) => r.data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').User>}
 */
export const getUser = (id) =>
  http.get(`/api/admin/users/${encodeURIComponent(id)}`).then((r) => r.data)

/**
 * @param {{ email: string, firstName: string, lastName: string, phone?: string, role: import('../types').RoleName }} body
 * @returns {Promise<import('../types').User>}
 */
export const inviteUser = (body) => http.post('/api/admin/users', body).then((r) => r.data)

/**
 * Send only changed fields.
 * @param {string} id
 * @param {{ firstName?: string, lastName?: string, phone?: string, role?: import('../types').RoleName }} body
 * @returns {Promise<import('../types').User>}
 */
export const updateUser = (id, body) =>
  http.patch(`/api/admin/users/${encodeURIComponent(id)}`, body).then((r) => r.data)

/**
 * CSV of the users matching the list filters (no paging). Text response, so API errors still
 * arrive as JSON for the client's error handling.
 * @param {Omit<UserListParams, 'page' | 'pageSize'>} params
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportUsers = (params) =>
  http
    .get('/api/admin/users/export', { params, timeout: 120_000 })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))

/**
 * @typedef {'activate' | 'deactivate' | 'resend-invite' | 'send-password-reset' | 'revoke-sessions'} UserAction
 */

/**
 * @param {string} id
 * @param {UserAction} action
 * @returns {Promise<import('../types').User | import('../types').MessageResponse>}
 */
export const userAction = (id, action) =>
  http.post(`/api/admin/users/${encodeURIComponent(id)}/${action}`).then((r) => r.data)

/**
 * Courses a staff member is assigned to (only matters when their role is limited to them).
 * @param {string} id
 * @returns {Promise<{ id: string, slug: string, status: string, title: string, assignedAt: string }[]>}
 */
export const getUserCourses = (id) =>
  http.get(`/api/admin/users/${encodeURIComponent(id)}/courses`).then((r) => r.data)

/**
 * @typedef {object} EmailSetting
 * @property {boolean} enabled
 * @property {string[]} emails names of the emails this setting switches off
 * @property {number} skipped emails not sent because the setting was off
 * @property {string | null} lastSkippedAt
 *
 * @typedef {object} UserSettings
 * @property {{ languageCode: string, languageName: string | null, languageNativeName: string | null,
 *   timezone: string, captionsEnabled: boolean, emailCourseUpdates: boolean,
 *   emailAssessmentReminders: boolean, emailCertificationNotices: boolean,
 *   updatedAt: string | null, saved: boolean }} preferences
 * @property {Record<'emailCourseUpdates' | 'emailAssessmentReminders' | 'emailCertificationNotices', EmailSetting>} emailSettings
 * @property {{ current: { terms: string, privacyPolicy: string },
 *   items: { type: 'terms' | 'privacy_policy' | 'marketing', version: string | null, granted: boolean, updatedAt: string }[] }} consents
 * @property {{ id: string, userAgent: string | null, ipAddress: string | null, createdAt: string,
 *   lastUsedAt: string, expiresAt: string }[]} sessions signed-in devices
 */

/**
 * The user's own settings, consents and signed-in devices (read-only for staff).
 * @param {string} id
 * @returns {Promise<UserSettings>}
 */
export const getUserSettings = (id) =>
  http.get(`/api/admin/users/${encodeURIComponent(id)}/settings`).then((r) => r.data)

/**
 * Replaces the staff member's assigned courses.
 * @param {string} id
 * @param {string[]} courseIds
 */
export const setUserCourses = (id, courseIds) =>
  http.put(`/api/admin/users/${encodeURIComponent(id)}/courses`, { courseIds }).then((r) => r.data)

/**
 * Everything stored about the user, as a JSON file (data access requests).
 * @param {string} id
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportUserData = (id) =>
  http
    .get(`/api/admin/users/${encodeURIComponent(id)}/data-export`, {
      timeout: 120_000,
      responseType: 'text',
      transformResponse: (d) => d,
    })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))

/**
 * Closes a student's account for good: personal details are removed, learning and payment
 * records are kept without them. Can't be undone.
 * @param {string} id
 * @param {{ reason?: string, ticketId?: string }} body
 * @returns {Promise<import('../types').User>}
 */
export const anonymiseUser = (id, body) =>
  http.post(`/api/admin/users/${encodeURIComponent(id)}/anonymise`, body).then((r) => r.data)
