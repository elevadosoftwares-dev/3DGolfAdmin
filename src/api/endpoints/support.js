/**
 * Student help requests for staff (`/api/admin/support`, needs `support.manage`).
 * @module api/endpoints/support
 */
import { http } from '../client'

const t = (id) => `/api/admin/support/requests/${encodeURIComponent(id)}`
const data = (r) => r.data

/**
 * @typedef {'course' | 'assessment' | 'certificate' | 'payment' | 'technical' | 'account' | 'data_request' | 'other'} SupportCategory
 * @typedef {'export' | 'deletion' | 'correction'} DataRequestKind
 * @typedef {'open' | 'answered' | 'resolved'} TicketStatus
 * @typedef {'low' | 'normal' | 'high'} TicketPriority
 */

/**
 * @typedef {object} Ticket
 * @property {string} id
 * @property {string} number e.g. SUP-1001
 * @property {string} subject
 * @property {SupportCategory} category
 * @property {DataRequestKind | null} dataRequest
 * @property {TicketStatus} status
 * @property {TicketPriority} priority
 * @property {{ id: string, title: string } | null} course
 * @property {string | null} lastMessage short preview of the latest (non-internal) message
 * @property {number} messageCount
 * @property {string} lastMessageAt
 * @property {string} createdAt
 * @property {string | null} resolvedAt
 * @property {string | null} firstResponseAt
 * @property {string | null} lastStaffReplyAt
 * @property {{ id: string, name: string, email: string, anonymised: boolean }} student
 * @property {{ id: string, name: string } | null} assignedTo
 */

/**
 * @typedef {object} TicketMessage
 * @property {string} id
 * @property {string} body
 * @property {boolean} fromStaff
 * @property {boolean} internal staff-only note
 * @property {{ id: string, name: string } | null} author
 * @property {string} createdAt
 */

/**
 * @typedef {Ticket & {
 *   messages: TicketMessage[],
 *   otherRequests: { id: string, number: string, subject: string, status: TicketStatus, createdAt: string }[],
 * }} TicketDetail
 */

/**
 * @typedef {object} TicketListParams
 * @property {string} [q] number, subject, student name or email
 * @property {TicketStatus | 'active'} [status] active = open or answered
 * @property {SupportCategory} [category]
 * @property {'me' | 'unassigned' | string} [assigned]
 * @property {string} [courseId]
 * @property {string} [userId]
 * @property {'waiting' | 'newest' | 'updated'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {TicketListParams} params
 * @returns {Promise<import('../types').Paginated<Ticket>>}
 */
export const listTickets = (params) =>
  http.get('/api/admin/support/requests', { params }).then(data)

/** @returns {Promise<{ open: number, answered: number, unassigned: number, mine: number, dataRequests: number }>} */
export const getSupportSummary = () => http.get('/api/admin/support/summary').then(data)

/** @returns {Promise<{ id: string, firstName: string, lastName: string, email: string, roleLabel: string }[]>} */
export const listSupportStaff = () => http.get('/api/admin/support/staff').then(data)

/**
 * @param {string} id
 * @returns {Promise<TicketDetail>}
 */
export const getTicket = (id) => http.get(t(id)).then(data)

/**
 * Reply to the student (emailed) or add an internal note. `resolve` also closes the request.
 * @param {string} id
 * @param {{ message: string, internal?: boolean, resolve?: boolean }} body
 * @returns {Promise<TicketDetail>}
 */
export const replyToTicket = (id, body) => http.post(`${t(id)}/messages`, body).then(data)

/**
 * @param {string} id
 * @param {{ status?: TicketStatus, priority?: TicketPriority, assignedTo?: string | null, category?: SupportCategory, dataRequest?: DataRequestKind, courseId?: string | null }} body
 * @returns {Promise<TicketDetail>}
 */
export const updateTicket = (id, body) => http.patch(t(id), body).then(data)

/**
 * @typedef {object} SupportSettings
 * @property {string | null} contactEmail shown to students
 * @property {string | null} contactPhone
 * @property {string | null} hours e.g. "Mon–Fri, 9am–5pm UK time"
 * @property {number} responseTimeHours usual reply time, quoted in the confirmation email
 * @property {string | null} notifyEmail where new requests are announced (empty: staff with support access)
 * @property {string | null} updatedAt
 */

/** @returns {Promise<SupportSettings>} */
export const getSupportSettings = () => http.get('/api/admin/support/settings').then(data)

/**
 * @param {Partial<Omit<SupportSettings, 'updatedAt'>>} body
 * @returns {Promise<SupportSettings>}
 */
export const saveSupportSettings = (body) =>
  http.put('/api/admin/support/settings', body).then(data)
