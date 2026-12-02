/**
 * Where files live in the media library. The top level is one place per language plus
 * Shared (files any language may use); folders sit inside those. A place is
 * `{ language, folderId }` where `language` is a language code or `shared`, and
 * `folderId` is null for the language's top level. In URLs and selects it is written as
 * `es` or `es/<folderId>`.
 * @module lib/mediaPlaces
 */

export const SHARED = 'shared'

/** @typedef {{ language: string, folderId: string | null }} MediaPlace */

/** @param {MediaPlace} place */
export const encodePlace = (place) =>
  place.folderId ? `${place.language}/${place.folderId}` : place.language

/**
 * @param {string | null | undefined} value
 * @returns {MediaPlace | null}
 */
export function decodePlace(value) {
  if (!value) return null
  const [language, folderId = null] = value.split('/')
  return language ? { language, folderId: folderId || null } : null
}

/** The place of a file or folder from its `languageCode` (null = Shared). */
export const languageOf = (languageCode) => languageCode ?? SHARED

/**
 * Body fields for the API: `languageCode` (null = Shared) and `folderId`.
 * @param {MediaPlace} place
 */
export const placeToApi = (place) => ({
  languageCode: place.language === SHARED ? null : place.language,
  folderId: place.folderId,
})

/**
 * Languages to show in the library: active ones, plus inactive ones that still hold files
 * or folders. Default language first (the API's order).
 * @param {import('@/api/types').MediaTree | undefined} tree
 */
export function visibleLanguages(tree) {
  return (tree?.languages ?? []).filter((l) => l.isActive || l.fileCount > 0 || l.folderCount > 0)
}

/**
 * Name of a language place ("Spanish") or "Shared".
 * @param {import('@/api/types').MediaTree | undefined} tree
 * @param {string} language
 */
export function languageLabel(tree, language) {
  if (language === SHARED) return 'Shared'
  return tree?.languages.find((l) => l.code === language)?.name ?? language.toUpperCase()
}

/**
 * Folders directly inside a place, A–Z.
 * @param {import('@/api/types').MediaFolder[]} folders
 * @param {string} language
 * @param {string | null} parentId
 */
export function childFolders(folders, language, parentId) {
  return folders
    .filter((f) => languageOf(f.languageCode) === language && (f.parentId ?? null) === parentId)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

/**
 * The folders from the top of the language down to `folderId` (inclusive).
 * Missing folders end the path (e.g. deleted while the page was open).
 * @param {import('@/api/types').MediaFolder[]} folders
 * @param {string | null} folderId
 * @returns {import('@/api/types').MediaFolder[]}
 */
export function folderPath(folders, folderId) {
  const byId = new Map(folders.map((f) => [f.id, f]))
  const path = []
  let current = folderId ? byId.get(folderId) : null
  while (current && path.length < 20) {
    path.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : null
  }
  return path
}

/**
 * "Spanish › Putting course › Module 1"
 * @param {import('@/api/types').MediaTree | undefined} tree
 * @param {MediaPlace} place
 */
export function placeLabel(tree, place) {
  const names = folderPath(tree?.folders ?? [], place.folderId).map((f) => f.name)
  return [languageLabel(tree, place.language), ...names].join(' › ')
}

/**
 * Every place as a flat, indented list, for selects (move to, upload to).
 * `languages` limits it (e.g. a lesson's language and Shared).
 * @param {import('@/api/types').MediaTree | undefined} tree
 * @param {{ languages?: string[] }} [options]
 * @returns {{ value: string, label: string, depth: number, place: MediaPlace }[]}
 */
export function placeOptions(tree, { languages } = {}) {
  if (!tree) return []
  const roots = [...visibleLanguages(tree).map((l) => l.code), SHARED].filter(
    (code) => !languages || languages.includes(code),
  )
  const out = []
  const walk = (language, parentId, depth, prefix) => {
    for (const folder of childFolders(tree.folders, language, parentId)) {
      const place = { language, folderId: folder.id }
      const label = `${prefix} › ${folder.name}`
      out.push({ value: encodePlace(place), label, depth, place })
      walk(language, folder.id, depth + 1, label)
    }
  }
  for (const language of roots) {
    const place = { language, folderId: null }
    const label = languageLabel(tree, language)
    out.push({ value: encodePlace(place), label, depth: 0, place })
    walk(language, null, 1, label)
  }
  return out
}

/**
 * Whether a file in `assetLanguage` (null = Shared) can be used by a lesson in `language`.
 * @param {string | null | undefined} assetLanguage
 * @param {string} language
 */
export const usableIn = (assetLanguage, language) => !assetLanguage || assetLanguage === language

/**
 * The same checks as the API for a folder name, or '' when it is fine.
 * @param {string} name
 */
export function folderNameError(name) {
  const trimmed = name.trim()
  if (!trimmed) return 'Enter a folder name'
  if (trimmed.length > 100) return 'Use at most 100 characters'
  if (/[\\/]/.test(trimmed)) return 'Folder names can’t contain / or \\'
  return ''
}
