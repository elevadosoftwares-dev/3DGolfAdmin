/**
 * Online store for staff: orders paid through Stripe (`/api/admin/orders`) and coupons
 * (`/api/admin/coupons`).
 * @module api/endpoints/store
 */
import { http } from '../client'

const o = (id) => `/api/admin/orders/${encodeURIComponent(id)}`
const c = (id) => `/api/admin/coupons/${encodeURIComponent(id)}`
const data = (r) => r.data

/**
 * @typedef {object} OrderListParams
 * @property {string} [q] order number, student name or email
 * @property {import('../types').Order['status']} [status]
 * @property {string} [from] ISO datetime, inclusive (order created)
 * @property {string} [to] ISO datetime, exclusive
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * `online`: whether checkout can take payments (Stripe keys set) or fakes them (test mode).
 * @param {OrderListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').Order> & { online: { enabled: boolean, testMode: boolean } }>}
 */
export const listOrders = (params) => http.get('/api/admin/orders', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').Order>}
 */
export const getOrder = (id) => http.get(o(id)).then(data)

/**
 * Refunds through Stripe: everything left, or `amountMinor`.
 * @param {string} id
 * @param {{ amountMinor?: number, reason?: string }} body
 * @returns {Promise<import('../types').Order>}
 */
export const refundOrder = (id, body) => http.post(`${o(id)}/refund`, body).then(data)

/** @returns {Promise<{ data: import('../types').Coupon[] }>} */
export const listCoupons = () => http.get('/api/admin/coupons').then(data)

/**
 * @param {object} body see `couponDraftToBody` in `lib/store`
 * @returns {Promise<import('../types').Coupon>}
 */
export const createCoupon = (body) => http.post('/api/admin/coupons', body).then(data)

/**
 * @param {string} id
 * @param {object} body any coupon fields
 * @returns {Promise<import('../types').Coupon>}
 */
export const updateCoupon = (id, body) => http.patch(c(id), body).then(data)

/**
 * Only coupons never used in an order (`COUPON_USED` otherwise: switch it off instead).
 * @param {string} id
 */
export const deleteCoupon = (id) => http.delete(c(id)).then(() => undefined)
