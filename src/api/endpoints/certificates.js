/**
 * Certificates: templates, per-course settings, the register and staff actions.
 * @module api/endpoints/certificates
 */
import { http } from '../client'

const enc = encodeURIComponent
const c = (id) => `/api/admin/certificates/${enc(id)}`
const t = (id) => `/api/admin/certificate-templates/${enc(id)}`
const data = (r) => r.data
/** A file response: the Blob and the server's file name. */
const file = (r) => ({ blob: r.data, filename: r.headers['content-disposition'] ?? null })
const PDF = { responseType: /** @type {const} */ ('blob'), timeout: 120_000 }

// ---- Templates -------------------------------------------------------------

/** @returns {Promise<{ data: import('../types').CertificateTemplate[] }>} */
export const listTemplates = () => http.get('/api/admin/certificate-templates').then(data)

/**
 * @param {import('../types').CertificateTemplateInput} body
 * @returns {Promise<import('../types').CertificateTemplate>}
 */
export const createTemplate = (body) =>
  http.post('/api/admin/certificate-templates', body).then(data)

/**
 * @param {string} id
 * @param {Partial<import('../types').CertificateTemplateInput>} body
 * @returns {Promise<import('../types').CertificateTemplate>}
 */
export const updateTemplate = (id, body) => http.patch(t(id), body).then(data)

/** @param {string} id */
export const deleteTemplate = (id) => http.delete(t(id)).then(() => undefined)

/**
 * A sample certificate drawn with the template.
 * @param {string} id
 * @returns {Promise<{ blob: Blob, filename: string | null }>}
 */
export const previewTemplate = (id) => http.get(`${t(id)}/preview`, PDF).then(file)

// ---- Course settings -------------------------------------------------------

const settingsPath = (courseId) => `/api/admin/courses/${enc(courseId)}/certificate-settings`

/**
 * @param {string} courseId
 * @returns {Promise<import('../types').CertificateSettings>}
 */
export const getCourseSettings = (courseId) => http.get(settingsPath(courseId)).then(data)

/**
 * Switching certificates on also issues them to students who already qualify (`issuedNow`).
 * @param {string} courseId
 * @param {{ enabled: boolean, templateId: string | null, credentialName: string | null, validityMonths: number | null }} body
 * @returns {Promise<import('../types').CertificateSettings & { issuedNow: number }>}
 */
export const saveCourseSettings = (courseId, body) =>
  http.put(settingsPath(courseId), body).then(data)

// ---- Register --------------------------------------------------------------

/**
 * @typedef {object} CertificateListParams
 * @property {string} [q] number, student, course or credential
 * @property {string} [courseId]
 * @property {string} [userId]
 * @property {string} [enrolmentId]
 * @property {'active' | 'expired' | 'revoked' | 'superseded'} [status]
 * @property {'automatic' | 'manual' | 'reissue'} [issueType]
 * @property {'true' | 'false'} [override]
 * @property {'requested'} [renewal] only certificates the student asked to renew
 * @property {string} [from] ISO datetime, inclusive (issued)
 * @property {string} [to] ISO datetime, exclusive
 * @property {'newest' | 'oldest' | 'expiring'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {CertificateListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').Certificate>>}
 */
export const listCertificates = (params) =>
  http.get('/api/admin/certificates', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').Certificate>}
 */
export const getCertificate = (id) => http.get(c(id)).then(data)

/**
 * The PDF; revoked and replaced certificates carry a watermark.
 * @param {string} id
 * @returns {Promise<{ blob: Blob, filename: string | null }>}
 */
export const certificatePdf = (id) => http.get(`${c(id)}/pdf`, PDF).then(file)

/**
 * Requirements and certificate history of one enrolment.
 * @param {string} enrolmentId
 * @returns {Promise<import('../types').EnrolmentCertificate>}
 */
export const enrolmentCertificate = (enrolmentId) =>
  http.get('/api/admin/certificates/eligibility', { params: { enrolmentId } }).then(data)

/**
 * @param {Omit<CertificateListParams, 'page' | 'pageSize'>} params
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportCertificates = (params) =>
  http
    .get('/api/admin/certificates/export', { params, timeout: 120_000 })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))

// ---- Actions ---------------------------------------------------------------

/**
 * Issue by hand. A student who hasn't met the requirements needs `override: true`
 * (the API answers `409 NOT_ELIGIBLE` with the eligibility otherwise).
 * @param {{ enrolmentId: string, reason: string, override?: boolean }} body
 * @returns {Promise<import('../types').Certificate>}
 */
export const issueCertificate = (body) => http.post('/api/admin/certificates', body).then(data)

/**
 * Replace a current certificate with a new number. `expiresAt`: omit to keep, null for none.
 * @param {string} id
 * @param {{ reason: string, expiresAt?: string | null }} body
 * @returns {Promise<import('../types').Certificate>}
 */
export const reissueCertificate = (id, body) => http.post(`${c(id)}/reissue`, body).then(data)

/**
 * @param {string} id
 * @param {{ reason: string }} body
 * @returns {Promise<import('../types').Certificate>}
 */
export const revokeCertificate = (id, body) => http.post(`${c(id)}/revoke`, body).then(data)
