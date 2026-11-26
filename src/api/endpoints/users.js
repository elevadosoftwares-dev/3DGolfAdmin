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
