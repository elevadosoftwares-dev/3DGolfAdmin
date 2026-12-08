/**
 * Translations of the student app's own text (`/api/admin/app-texts`).
 * Reading needs `courses.read`; saving needs `languages.manage`.
 * @module api/endpoints/appTexts
 */
import { http } from '../client'

/**
 * Every app text with its translation in `language` (`value` null when missing).
 * @param {string} language
 * @returns {Promise<import('../types').AppTextList>}
 */
export const listAppTexts = (language) =>
  http.get('/api/admin/app-texts', { params: { language } }).then((r) => r.data)

/**
 * Saves translations; an empty string removes one (the app shows English again).
 * Fails with `PLACEHOLDER_MISMATCH` (details name the texts) or `UNKNOWN_TEXT`.
 * @param {string} language
 * @param {Record<string, string>} texts English text -> translation
 * @returns {Promise<{ saved: number, removed: number, done: number, total: number }>}
 */
export const saveAppTexts = (language, texts) =>
  http.put(`/api/admin/app-texts/${encodeURIComponent(language)}`, { texts }).then((r) => r.data)
