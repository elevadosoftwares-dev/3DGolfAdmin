/**
 * Labels and helpers for student help requests.
 * @module lib/support
 */

/** @type {Record<import('@/api/endpoints/support').SupportCategory, string>} */
export const SUPPORT_CATEGORY = {
  course: 'Course content',
  assessment: 'Assessments',
  certificate: 'Certificates',
  payment: 'Payments & orders',
  technical: 'Technical problem',
  account: 'Account & login',
  data_request: 'Personal data request',
  other: 'Something else',
}

/** @type {Record<import('@/api/endpoints/support').DataRequestKind, string>} */
export const DATA_REQUEST = {
  export: 'Copy of my data',
  deletion: 'Delete my account',
  correction: 'Correct my details',
}

/** @type {Record<import('@/api/endpoints/support').TicketStatus, string>} */
export const TICKET_STATUS = {
  open: 'Waiting for us',
  answered: 'Waiting for student',
  resolved: 'Resolved',
}

/** @type {Record<import('@/api/endpoints/support').TicketPriority, string>} */
export const TICKET_PRIORITY = { low: 'Low', normal: 'Normal', high: 'High' }

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))

export const SUPPORT_CATEGORY_OPTIONS = options(SUPPORT_CATEGORY)
export const DATA_REQUEST_OPTIONS = options(DATA_REQUEST)
export const TICKET_STATUS_OPTIONS = options(TICKET_STATUS)
export const TICKET_PRIORITY_OPTIONS = options(TICKET_PRIORITY)

/** Inbox tabs: `status` values sent to the API. */
export const INBOX_TABS = [
  { value: 'open', label: 'Waiting for us' },
  { value: 'answered', label: 'Waiting for student' },
  { value: 'active', label: 'All open' },
  { value: 'resolved', label: 'Resolved' },
]

export const INBOX_SORTS = [
  { value: 'waiting', label: 'Waiting longest' },
  { value: 'newest', label: 'Newest first' },
  { value: 'updated', label: 'Recently updated' },
]

/** "Delete my account" style label for a request's category. */
export function categoryLabel(ticket) {
  if (ticket.category === 'data_request' && ticket.dataRequest) {
    return `Data request: ${DATA_REQUEST[ticket.dataRequest] ?? ticket.dataRequest}`
  }
  return SUPPORT_CATEGORY[ticket.category] ?? ticket.category
}

const HOUR_MS = 60 * 60 * 1000

/**
 * How long the student has been waiting for an answer, when they are (status open).
 * @param {{ status: string, lastMessageAt: string }} ticket
 * @param {Date} [now]
 * @returns {{ hours: number, overdue: boolean } | null} overdue after `limitHours`
 */
export function waitingTime(ticket, limitHours = 24, now = new Date()) {
  if (ticket.status !== 'open') return null
  const hours = Math.max(0, (now.getTime() - new Date(ticket.lastMessageAt).getTime()) / HOUR_MS)
  return { hours, overdue: hours >= limitHours }
}

/** "3 h" / "2 d" for a waiting time. */
export function formatWaiting(hours) {
  if (hours < 1) return 'under 1 h'
  if (hours < 48) return `${Math.floor(hours)} h`
  return `${Math.floor(hours / 24)} d`
}

/** "48 hours" → "2 days" for the response-time setting. */
export function responseTimeText(hours) {
  if (!hours) return ''
  if (hours % 24 === 0) return hours === 24 ? '1 day' : `${hours / 24} days`
  return hours === 1 ? '1 hour' : `${hours} hours`
}
