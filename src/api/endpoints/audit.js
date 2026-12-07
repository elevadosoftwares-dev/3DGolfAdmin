/**
 * Audit log (`/api/admin/audit-logs`).
 * @module api/endpoints/audit
 */
import { http } from '../client'

/**
 * @typedef {object} AuditLogParams
 * @property {string} [actorId]
 * @property {string} [action]
 * @property {string} [entityType]
 * @property {string} [entityId]
 * @property {string} [from] ISO datetime with offset, inclusive
 * @property {string} [to] ISO datetime with offset, exclusive
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {AuditLogParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').AuditLog>>}
 */
export const listAuditLogs = (params) =>
  http.get('/api/admin/audit-logs', { params }).then((r) => r.data)

/** Actions documented in the API collection (there is no endpoint that lists them). */
export const AUDIT_ACTIONS = [
  'user.invited',
  'user.updated',
  'user.activated',
  'user.deactivated',
  'user.invitation_resent',
  'user.invitation_accepted',
  'user.password_reset_sent',
  'user.password_reset',
  'user.password_changed',
  'user.email_changed',
  'user.sessions_revoked',
  'role.permissions_updated',
  'session.refresh_token_reuse',
  'order.created',
  'order.paid',
  'order.refund_requested',
  'order.refunded',
  'coupon.created',
  'coupon.updated',
  'coupon.deleted',
]

/** Entity types documented in the API collection. */
export const AUDIT_ENTITY_TYPES = [
  'user',
  'role',
  'session',
  'order',
  'coupon',
  'enrolment',
  'payment',
]
