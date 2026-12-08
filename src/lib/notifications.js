/**
 * Email labels and helpers for the email log, templates and reminder settings.
 * @module lib/notifications
 */

/** @type {Record<import('@/api/types').NotificationStatus, string>} */
export const NOTIFICATION_STATUS = {
  queued: 'Waiting',
  sending: 'Sending',
  sent: 'Sent',
  failed: 'Failed',
  skipped: 'Not sent',
  cancelled: 'Cancelled',
}

/** @type {Record<import('@/api/types').EmailCategory, string>} */
export const EMAIL_CATEGORY = {
  account: 'Account',
  course: 'Courses',
  payment: 'Payments',
  assessment: 'Assessments',
  certificate: 'Certificates',
  support: 'Support',
}

/** The student setting that turns a template off, as students see it in their settings. */
export const PREFERENCE_LABEL = {
  email_course_updates: 'Course updates',
  email_assessment_reminders: 'Assessment reminders',
  email_certification_notices: 'Certification notices',
}

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))

export const NOTIFICATION_FILTERS = {
  status: options(NOTIFICATION_STATUS),
  category: options(EMAIL_CATEGORY),
}

/**
 * Days as staff type them ("14, 3") → sorted, unique numbers (largest first).
 * @param {string} text
 * @returns {{ days: number[] } | { error: string }}
 */
export function parseDays(text) {
  const parts = text
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) return { days: [] }
  const days = []
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { error: 'Use whole numbers of days, separated by commas' }
    const n = Number(p)
    if (n < 1 || n > 365) return { error: 'Each reminder must be 1 to 365 days before' }
    if (!days.includes(n)) days.push(n)
  }
  if (days.length > 5) return { error: 'At most 5 reminders' }
  return { days: days.sort((a, b) => b - a) }
}

/** @param {number[]} days @returns {string} */
export const formatDays = (days) => days.join(', ')

/**
 * "14 and 3 days before", "1 day before", "Off".
 * @param {number[]} days
 */
export function describeDays(days) {
  if (days.length === 0) return 'Off'
  const sorted = [...days].sort((a, b) => b - a)
  const last = sorted.at(-1)
  const list = sorted.length === 1 ? String(last) : `${sorted.slice(0, -1).join(', ')} and ${last}`
  return `${list} ${last === 1 && sorted.length === 1 ? 'day' : 'days'} before`
}

/**
 * Inserts `{{name}}` into `text` at the selection, returning the new text and caret position.
 * @param {string} text
 * @param {string} name
 * @param {number} start selection start
 * @param {number} [end] selection end
 */
export function insertPlaceholder(text, name, start, end = start) {
  const token = `{{${name}}}`
  const next = text.slice(0, start) + token + text.slice(end)
  return { text: next, caret: start + token.length }
}

/** Placeholder names used in a text (as the API reads them). */
export const placeholdersIn = (text) =>
  [...text.matchAll(/\{\{\s*([A-Za-z][A-Za-z0-9]*)\s*\}\}/g)].map((m) => m[1])

/**
 * What a send attempt or status means, for the log's "Tries" column.
 * @param {Pick<import('@/api/types').Notification, 'status' | 'attempts' | 'maxAttempts'>} n
 */
export function triesText(n) {
  if (n.status === 'skipped') return '–'
  if (n.attempts === 0) return 'Not tried yet'
  return `${n.attempts} of ${n.maxAttempts}`
}
