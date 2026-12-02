/**
 * Media library (`/api/admin/media`): videos, PDFs, captions and images, filed by language
 * (each language has its own videos) and folder. Shared files (no language) can be used
 * by lessons in any language.
 * @module api/endpoints/media
 */
import { http } from '../client'

const path = (id) => `/api/admin/media/${encodeURIComponent(id)}`
const folderPath = (id) => `/api/admin/media/folders/${encodeURIComponent(id)}`

/**
 * @typedef {object} MediaListParams
 * @property {import('../types').MediaKind} [kind]
 * @property {string} [q]
 * @property {string} [language] a language code, or `shared`
 * @property {string} [folderId] a folder, or `root` (files in no folder)
 * @property {string} [usableIn] files a lesson in this language may use (it, or Shared)
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {MediaListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').MediaAsset>>}
 */
export const listMedia = (params) => http.get('/api/admin/media', { params }).then((r) => r.data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').MediaAssetDetail>}
 */
export const getMedia = (id) => http.get(path(id)).then((r) => r.data)

/**
 * Upload one file. The API detects the type from the file content.
 * @param {object} input
 * @param {File} input.file
 * @param {string} [input.title]
 * @param {import('../types').MediaKind} [input.kind] reject files of any other kind
 * @param {string | null} [input.languageCode] null = Shared
 * @param {string | null} [input.folderId] the file takes the folder's language
 * @param {(percent: number) => void} [input.onProgress]
 * @param {AbortSignal} [input.signal]
 * @returns {Promise<import('../types').MediaAsset>}
 */
export function uploadMedia({ file, title, kind, languageCode, folderId, onProgress, signal }) {
  const form = new FormData()
  form.append('file', file)
  if (title) form.append('title', title)
  if (kind) form.append('kind', kind)
  if (languageCode) form.append('languageCode', languageCode)
  if (folderId) form.append('folderId', folderId)
  return http
    .post('/api/admin/media', form, {
      // Videos can be up to 2 GB: no client-side time limit for uploads.
      timeout: 0,
      signal,
      onUploadProgress: (event) => {
        if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
      },
    })
    .then((r) => r.data)
}

/**
 * Rename (`title`) and/or move a file: `folderId`, or `folderId: null` with `languageCode`
 * (the top level of a language; null = Shared). Moving to another language fails with
 * `ASSET_LANGUAGE_IN_USE` (409) while lessons in a different language use the file.
 * @param {string} id
 * @param {{ title?: string | null, folderId?: string | null, languageCode?: string | null }} body
 * @returns {Promise<import('../types').MediaAsset>}
 */
export const updateMedia = (id, body) => http.patch(path(id), body).then((r) => r.data)

/**
 * Fails with `ASSET_IN_USE` (409) when a course or published version uses the file.
 * @param {string} id
 * @returns {Promise<void>}
 */
export const deleteMedia = (id) => http.delete(path(id)).then(() => undefined)

/** @returns {Promise<import('../types').MediaTree>} */
export const getMediaFolders = () => http.get('/api/admin/media/folders').then((r) => r.data)

/**
 * @param {{ name: string, parentId?: string | null, languageCode?: string | null }} body
 *   without a parent, `languageCode` picks the language (null = Shared)
 * @returns {Promise<import('../types').MediaFolder>}
 */
export const createMediaFolder = (body) =>
  http.post('/api/admin/media/folders', body).then((r) => r.data)

/**
 * @param {string} id
 * @param {{ name: string }} body
 * @returns {Promise<import('../types').MediaFolder>}
 */
export const renameMediaFolder = (id, body) => http.patch(folderPath(id), body).then((r) => r.data)

/**
 * Empty folders only (`FOLDER_NOT_EMPTY`, 409).
 * @param {string} id
 * @returns {Promise<void>}
 */
export const deleteMediaFolder = (id) => http.delete(folderPath(id)).then(() => undefined)
