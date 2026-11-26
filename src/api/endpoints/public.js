/**
 * Public, unauthenticated endpoints (`/api/public`).
 * @module api/endpoints/public
 */
import { http } from '../client'

/** @returns {Promise<import('../types').Language[]>} */
export const listLanguages = () =>
  http.get('/api/public/languages', { skipAuth: true }).then((r) => r.data)

/**
 * @typedef {object} CertificateCheck
 * @property {string} number
 * @property {'valid' | 'expired' | 'revoked' | 'replaced'} status
 * @property {string} studentName
 * @property {string} credentialName
 * @property {string} courseTitle
 * @property {string} awardedAt
 * @property {string} issuedAt
 * @property {string | null} expiresAt
 * @property {string | null} revokedAt
 * @property {string | null} replacedBy number of the certificate that replaced it
 */

/**
 * Check a certificate by its ID (public verification page). 404 `CERTIFICATE_NOT_FOUND`.
 * @param {string} number
 * @returns {Promise<CertificateCheck>}
 */
export const verifyCertificate = (number) =>
  http
    .get(`/api/public/certificates/${encodeURIComponent(number)}`, { skipAuth: true })
    .then((r) => r.data)
