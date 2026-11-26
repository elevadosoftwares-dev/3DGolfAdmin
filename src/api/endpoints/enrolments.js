/**
 * Enrolments: course access and progress (`/api/admin/enrolments`).
 * @module api/endpoints/enrolments
 */
import { http } from '../client'

const enc = encodeURIComponent
const e = (id) => `/api/admin/enrolments/${enc(id)}`
const data = (r) => r.data

/**
 * @typedef {object} EnrolmentListParams
 * @property {string} [q] student name/email or course title/slug
 * @property {string} [courseId]
 * @property {string} [userId]
 * @property {import('../types').EnrolmentFilterStatus} [status]
 * @property {'paid' | 'free' | 'unpaid'} [payment]
 * @property {'newest' | 'oldest' | 'expiresSoon' | 'lastActive' | 'student'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {EnrolmentListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').Enrolment>>}
 */
export const listEnrolments = (params) => http.get('/api/admin/enrolments', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').EnrolmentDetail>}
 */
export const getEnrolment = (id) => http.get(e(id)).then(data)

/**
 * Leave `expiresAt` out to use the course's access duration; `null` = never expires.
 * Answers 201 for a new enrolment, 200 with `reactivated: true` when an earlier one was reused.
 * Include `payment` to record money received at the same time (needs `payments.manage`).
 * @param {{ userId: string, courseId: string, expiresAt?: string | null, note?: string, payment?: import('../types').PaymentInput }} body
 * @returns {Promise<import('../types').Enrolment & { reactivated: boolean }>}
 */
export const createEnrolment = (body) => http.post('/api/admin/enrolments', body).then(data)

/**
 * Send exactly one of `days` or `expiresAt`.
 * @param {string} id
 * @param {{ days: number } | { expiresAt: string | null }} body
 * @returns {Promise<import('../types').Enrolment>}
 */
export const extendEnrolment = (id, body) => http.post(`${e(id)}/extend`, body).then(data)

/**
 * @param {string} id
 * @param {{ reason?: string }} body
 * @returns {Promise<import('../types').Enrolment>}
 */
export const revokeEnrolment = (id, body) => http.post(`${e(id)}/revoke`, body).then(data)

/**
 * @param {string} id
 * @param {{ expiresAt?: string | null }} [body]
 * @returns {Promise<import('../types').Enrolment>}
 */
export const restoreEnrolment = (id, body = {}) => http.post(`${e(id)}/restore`, body).then(data)

/**
 * CSV of the enrolments matching the list filters (no paging).
 * The response is text, so API errors still arrive as JSON for the client's error handling.
 * @param {Omit<EnrolmentListParams, 'page' | 'pageSize'>} params
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportEnrolments = (params) =>
  http
    .get('/api/admin/enrolments/export', { params, timeout: 120_000 })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))
