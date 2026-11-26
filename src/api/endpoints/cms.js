/**
 * Content pages and FAQs (`/api/admin/pages`, `/api/admin/faqs`). Need `pages.manage`.
 * @module api/endpoints/cms
 */
import { http } from '../client'

const enc = encodeURIComponent
const p = (slug) => `/api/admin/pages/${enc(slug)}`
const f = (id) => `/api/admin/faqs/${enc(id)}`
const data = (r) => r.data

// ---- Pages -------------------------------------------------------------------

/** @returns {Promise<import('../types').PageListItem[]>} */
export const listPages = () => http.get('/api/admin/pages').then(data)

/**
 * @param {string} slug
 * @returns {Promise<import('../types').PageDetail>}
 */
export const getPage = (slug) => http.get(p(slug)).then(data)

/**
 * @param {{ slug: string, languageCode: string, title: string, body?: string }} body
 * @returns {Promise<import('../types').PageDetail>}
 */
export const createPage = (body) => http.post('/api/admin/pages', body).then(data)

/** System pages (privacy policy, terms, refund policy) cannot be deleted. @param {string} slug */
export const deletePage = (slug) => http.delete(p(slug)).then(() => undefined)

/**
 * Saves the draft only.
 * @param {string} slug
 * @param {string} lang
 * @param {{ title: string, body: string }} body
 * @returns {Promise<import('../types').PageDetail>}
 */
export const savePageDraft = (slug, lang, body) =>
  http.put(`${p(slug)}/translations/${enc(lang)}`, body).then(data)

/** @param {string} slug @param {string} lang @returns {Promise<import('../types').PageDetail>} */
export const deletePageTranslation = (slug, lang) =>
  http.delete(`${p(slug)}/translations/${enc(lang)}`).then(data)

/**
 * @param {string} slug
 * @param {string} lang
 * @param {'publish' | 'unpublish'} action
 * @returns {Promise<import('../types').PageDetail>}
 */
export const pageTranslationAction = (slug, lang, action) =>
  http.post(`${p(slug)}/translations/${enc(lang)}/${action}`).then(data)

// ---- FAQs --------------------------------------------------------------------

/** @returns {Promise<import('../types').Faq[]>} in display order */
export const listFaqs = () => http.get('/api/admin/faqs').then(data)

/**
 * @param {{ category?: string | null, isPublished?: boolean, languageCode: string, question: string, answer: string }} body
 * @returns {Promise<import('../types').Faq>}
 */
export const createFaq = (body) => http.post('/api/admin/faqs', body).then(data)

/**
 * @param {string} id
 * @param {{ category?: string | null, isPublished?: boolean }} body
 * @returns {Promise<import('../types').Faq>}
 */
export const updateFaq = (id, body) => http.patch(f(id), body).then(data)

/** @param {string} id */
export const deleteFaq = (id) => http.delete(f(id)).then(() => undefined)

/** @param {string[]} faqIds @returns {Promise<import('../types').Faq[]>} */
export const reorderFaqs = (faqIds) => http.put('/api/admin/faqs/order', { faqIds }).then(data)

/**
 * @param {string} id
 * @param {string} lang
 * @param {{ question: string, answer: string }} body
 * @returns {Promise<import('../types').Faq>}
 */
export const saveFaqTranslation = (id, lang, body) =>
  http.put(`${f(id)}/translations/${enc(lang)}`, body).then(data)

/** @param {string} id @param {string} lang @returns {Promise<import('../types').Faq>} */
export const deleteFaqTranslation = (id, lang) =>
  http.delete(`${f(id)}/translations/${enc(lang)}`).then(data)
