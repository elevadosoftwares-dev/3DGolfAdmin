/**
 * Platform languages (`/api/admin/languages`).
 * Reading needs `courses.read`; changes need `languages.manage`.
 * @module api/endpoints/languages
 */
import { http } from '../client'

const path = (code) => `/api/admin/languages/${encodeURIComponent(code)}`

/** @returns {Promise<import('../types').AdminLanguage[]>} default first, then by name */
export const listAdminLanguages = () => http.get('/api/admin/languages').then((r) => r.data)

/**
 * @param {{ code: string, name: string, nativeName: string, isActive?: boolean }} body
 * @returns {Promise<import('../types').AdminLanguage>}
 */
export const createLanguage = (body) => http.post('/api/admin/languages', body).then((r) => r.data)

/**
 * @param {string} code
 * @param {{ name?: string, nativeName?: string, isActive?: boolean }} body
 * @returns {Promise<import('../types').AdminLanguage>}
 */
export const updateLanguage = (code, body) => http.patch(path(code), body).then((r) => r.data)

/**
 * @param {string} code
 * @returns {Promise<import('../types').AdminLanguage>}
 */
export const makeDefaultLanguage = (code) =>
  http.post(`${path(code)}/make-default`).then((r) => r.data)

/**
 * Fails with `LANGUAGE_IN_USE` when content or preferences use it (deactivate instead).
 * @param {string} code
 * @returns {Promise<void>}
 */
export const deleteLanguage = (code) => http.delete(path(code)).then(() => undefined)

/**
 * How much is translated into every language (overall and per area). Needs `courses.read`.
 * @returns {Promise<import('../types').TranslationStatus[]>}
 */
export const getTranslationStatus = () =>
  http.get('/api/admin/languages/translation-status').then((r) => r.data)

/**
 * One language's progress per area, with what is missing and links to fix it.
 * @param {string} code
 * @returns {Promise<import('../types').TranslationStatus>}
 */
export const getLanguageTranslationStatus = (code) =>
  http.get(`${path(code)}/translation-status`).then((r) => r.data)
