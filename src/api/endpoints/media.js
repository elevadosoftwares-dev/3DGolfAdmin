/**
 * Media library (`/api/admin/media`): videos, PDFs, captions and images.
 * @module api/endpoints/media
 */
import { http } from '../client'

const path = (id) => `/api/admin/media/${encodeURIComponent(id)}`

/**
 * @typedef {object} MediaListParams
 * @property {import('../types').MediaKind} [kind]
 * @property {string} [q]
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
 * @param {(percent: number) => void} [input.onProgress]
 * @param {AbortSignal} [input.signal]
 * @returns {Promise<import('../types').MediaAsset>}
 */
export function uploadMedia({ file, title, kind, onProgress, signal }) {
  const form = new FormData()
  form.append('file', file)
  if (title) form.append('title', title)
  if (kind) form.append('kind', kind)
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
 * @param {string} id
 * @param {{ title: string | null }} body
 * @returns {Promise<import('../types').MediaAsset>}
 */
export const renameMedia = (id, body) => http.patch(path(id), body).then((r) => r.data)

/**
 * Fails with `ASSET_IN_USE` (409) when a course or published version uses the file.
 * @param {string} id
 * @returns {Promise<void>}
 */
export const deleteMedia = (id) => http.delete(path(id)).then(() => undefined)
