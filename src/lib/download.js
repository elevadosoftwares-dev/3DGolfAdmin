/**
 * Saving files the API returns (CSV exports).
 * @module lib/download
 */

/**
 * File name from a `Content-Disposition` header.
 * @param {string | null | undefined} header e.g. `attachment; filename="enrolments-2026-11-25.csv"`
 * @param {string} fallback
 * @returns {string}
 */
export function filenameFromDisposition(header, fallback) {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header || '')
  if (!match) return fallback
  try {
    return decodeURIComponent(match[1].trim())
  } catch {
    return match[1].trim()
  }
}

/**
 * Starts a browser download of a file (e.g. a PDF).
 * @param {Blob} blob
 * @param {string} filename
 */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Opens a file in a new tab (PDF previews). The tab is opened first, synchronously with the
 * click, so pop-up blockers allow it; falls back to a download if the tab was blocked.
 * @param {() => Promise<{ blob: Blob, filename: string | null }>} load
 * @param {string} fallbackName
 */
export async function openBlob(load, fallbackName) {
  const tab = window.open('', '_blank')
  try {
    const { blob, filename } = await load()
    const url = URL.createObjectURL(blob)
    if (tab && !tab.closed) tab.location.href = url
    else saveBlob(blob, filenameFromDisposition(filename, fallbackName))
    // The tab keeps its own copy once loaded.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    throw error
  }
}

/**
 * Starts a browser download of CSV text. Adds a byte order mark so Excel reads UTF-8 names.
 * @param {string} text
 * @param {string} filename
 */
export function saveCsv(text, filename) {
  const bom = String.fromCharCode(0xfeff)
  const body = text.startsWith(bom) ? text : bom + text
  const url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before freeing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
