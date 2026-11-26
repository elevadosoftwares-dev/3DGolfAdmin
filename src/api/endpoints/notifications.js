/**
 * Emails: templates, reminder settings, the email log and course announcements.
 * @module api/endpoints/notifications
 */
import { http } from '../client'

const enc = encodeURIComponent
const data = (r) => r.data
const tpl = (key) => `/api/admin/email-templates/${enc(key)}`
const n = (id) => `/api/admin/notifications/${enc(id)}`
const ann = (courseId) => `/api/admin/courses/${enc(courseId)}/announcements`

// ---- Templates -------------------------------------------------------------

/** @returns {Promise<{ data: import('../types').EmailTemplate[] }>} */
export const listEmailTemplates = () => http.get('/api/admin/email-templates').then(data)

/**
 * @param {string} key
 * @returns {Promise<import('../types').EmailTemplateDetail>}
 */
export const getEmailTemplate = (key) => http.get(tpl(key)).then(data)

/**
 * Saves the text for one language (`400 TEMPLATE_INVALID` lists placeholder problems).
 * @param {string} key
 * @param {string} lang
 * @param {{ subject: string, body: string }} body
 * @returns {Promise<import('../types').EmailTemplateDetail>}
 */
export const saveEmailTemplateText = (key, lang, body) =>
  http.put(`${tpl(key)}/translations/${enc(lang)}`, body).then(data)

/**
 * Back to the default text for a language.
 * @returns {Promise<import('../types').EmailTemplateDetail>}
 */
export const resetEmailTemplateText = (key, lang) =>
  http.delete(`${tpl(key)}/translations/${enc(lang)}`).then(data)

/**
 * @param {string} key
 * @param {boolean} enabled
 * @returns {Promise<import('../types').EmailTemplateDetail>}
 */
export const setEmailTemplateEnabled = (key, enabled) =>
  http.patch(tpl(key), { enabled }).then(data)

/**
 * The email with sample values. Pass `subject` and `body` to preview unsaved text.
 * @param {string} key
 * @param {{ language?: string, subject?: string, body?: string }} body
 * @returns {Promise<{ subject: string, body: string, problems: { field: string, message: string }[] }>}
 */
export const previewEmailTemplate = (key, body) => http.post(`${tpl(key)}/preview`, body).then(data)

/**
 * Sends the email with sample values to the signed-in staff member.
 * @param {string} key
 * @param {{ language?: string, subject?: string, body?: string }} body
 * @returns {Promise<{ id: string, status: string, to: string }>}
 */
export const sendTestEmail = (key, body) => http.post(`${tpl(key)}/test`, body).then(data)

// ---- Settings --------------------------------------------------------------

/** @returns {Promise<import('../types').NotificationSettings>} */
export const getNotificationSettings = () => http.get('/api/admin/notification-settings').then(data)

/**
 * @param {Pick<import('../types').NotificationSettings, 'courseExpiryDays' | 'certificateExpiryDays' | 'retakeDeadlineDays' | 'renewalUrl' | 'maxAttempts'>} body
 * @returns {Promise<import('../types').NotificationSettings>}
 */
export const saveNotificationSettings = (body) =>
  http.put('/api/admin/notification-settings', body).then(data)

// ---- Log -------------------------------------------------------------------

/**
 * @typedef {object} NotificationListParams
 * @property {string} [q] address, subject or name
 * @property {'queued' | 'sending' | 'sent' | 'failed' | 'skipped' | 'cancelled'} [status]
 * @property {string} [templateKey]
 * @property {'account' | 'course' | 'payment' | 'assessment' | 'certificate'} [category]
 * @property {string} [userId]
 * @property {string} [relatedType]
 * @property {string} [relatedId]
 * @property {string} [from] ISO datetime, inclusive
 * @property {string} [to] ISO datetime, exclusive
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {NotificationListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').Notification>>}
 */
export const listNotifications = (params) =>
  http.get('/api/admin/notifications', { params }).then(data)

/** @returns {Promise<import('../types').NotificationSummary>} */
export const notificationSummary = () => http.get('/api/admin/notifications/summary').then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').NotificationDetail>}
 */
export const getNotification = (id) => http.get(n(id)).then(data)

/** @param {string} id @returns {Promise<import('../types').NotificationDetail>} */
export const retryNotification = (id) => http.post(`${n(id)}/retry`).then(data)

/** @param {string} id @returns {Promise<import('../types').NotificationDetail>} */
export const cancelNotification = (id) => http.post(`${n(id)}/cancel`).then(data)

/**
 * Retries every failed email matching the filters.
 * @param {Omit<NotificationListParams, 'status' | 'page' | 'pageSize'>} body
 * @returns {Promise<{ retried: number }>}
 */
export const retryFailedNotifications = (body) =>
  http.post('/api/admin/notifications/retry-failed', body).then(data)

/**
 * Checks for due reminders and sends what is due now.
 * @returns {Promise<{ reminders: { ran: boolean, courses?: number, certificates?: number, retakes?: number }, sent: number, failed: number }>}
 */
export const runNotifications = () =>
  http.post('/api/admin/notifications/run', undefined, { timeout: 120_000 }).then(data)

/**
 * @param {Omit<NotificationListParams, 'page' | 'pageSize'>} params
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportNotifications = (params) =>
  http
    .get('/api/admin/notifications/export', { params, timeout: 120_000 })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))

// ---- Announcements -----------------------------------------------------------

/**
 * @param {string} courseId
 * @param {{ page?: number, pageSize?: number }} params
 * @returns {Promise<import('../types').Paginated<import('../types').Announcement>>}
 */
export const listAnnouncements = (courseId, params) =>
  http.get(ann(courseId), { params }).then(data)

/**
 * Posts and emails it to the course's students.
 * @param {string} courseId
 * @param {{ title: string, body: string, audience: 'active' | 'all' }} body
 * @returns {Promise<import('../types').Announcement>}
 */
export const createAnnouncement = (courseId, body) => http.post(ann(courseId), body).then(data)

/** @param {string} courseId @param {string} id */
export const deleteAnnouncement = (courseId, id) =>
  http.delete(`${ann(courseId)}/${enc(id)}`).then(() => undefined)

// ---- Certificate renewal requests ------------------------------------------------

/**
 * Closes a student's renewal request without reissuing.
 * @param {string} certificateId
 * @param {{ note?: string | null }} body
 * @returns {Promise<import('../types').Certificate>}
 */
export const dismissRenewalRequest = (certificateId, body) =>
  http
    .post(`/api/admin/certificates/${enc(certificateId)}/renewal-request/dismiss`, body)
    .then(data)
