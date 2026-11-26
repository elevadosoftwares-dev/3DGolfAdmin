/**
 * Payments recorded by staff (`/api/admin/payments`).
 * @module api/endpoints/payments
 */
import { http } from '../client'

const p = (id) => `/api/admin/payments/${encodeURIComponent(id)}`
const data = (r) => r.data

/**
 * @typedef {object} PaymentListParams
 * @property {string} [q] student, course or reference
 * @property {'course' | 'retake_fee'} [purpose]
 * @property {string} [method]
 * @property {'paid' | 'voided'} [status]
 * @property {string} [courseId]
 * @property {string} [userId]
 * @property {string} [enrolmentId]
 * @property {string} [assessmentId]
 * @property {string} [from] ISO datetime, inclusive
 * @property {string} [to] ISO datetime, exclusive
 * @property {'newest' | 'oldest' | 'amount'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {PaymentListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').Payment> & { totals: import('../types').PaymentTotal[] }>}
 */
export const listPayments = (params) => http.get('/api/admin/payments', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').Payment>}
 */
export const getPayment = (id) => http.get(p(id)).then(data)

/**
 * `purpose: 'course'` needs `enrolmentId`; `purpose: 'retake_fee'` needs `assessmentId` and `userId`.
 * @param {import('../types').PaymentInput & ({ purpose: 'course', enrolmentId: string } | { purpose: 'retake_fee', assessmentId: string, userId: string })} body
 * @returns {Promise<import('../types').Payment>}
 */
export const recordPayment = (body) => http.post('/api/admin/payments', body).then(data)

/**
 * @param {string} id
 * @param {{ reason: string }} body
 * @returns {Promise<import('../types').Payment>}
 */
export const voidPayment = (id, body) => http.post(`${p(id)}/void`, body).then(data)

/**
 * @param {Omit<PaymentListParams, 'page' | 'pageSize'>} params
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportPayments = (params) =>
  http
    .get('/api/admin/payments/export', { params, timeout: 120_000 })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))
