/**
 * Helpers for courses, media and content pages.
 * @module lib/content
 */

/**
 * Upload rules per file kind. The API checks the real file content; `accept` only filters
 * the file picker. Limits mirror the API defaults (`MAX_VIDEO_UPLOAD_MB`, `MAX_DOCUMENT_UPLOAD_MB`).
 * @type {Record<import('@/api/types').MediaKind, { label: string, plural: string, accept: string, types: string, maxMb: number }>}
 */
export const MEDIA_KINDS = {
  video: {
    label: 'Video',
    plural: 'Videos',
    accept: 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm',
    types: 'MP4, MOV or WebM',
    maxMb: 2048,
  },
  document: {
    label: 'PDF',
    plural: 'PDFs',
    accept: 'application/pdf,.pdf',
    types: 'PDF',
    maxMb: 50,
  },
  caption: {
    label: 'Captions',
    plural: 'Caption files',
    accept: 'text/vtt,.vtt',
    types: 'WebVTT (.vtt)',
    maxMb: 2,
  },
  image: {
    label: 'Image',
    plural: 'Images',
    accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
    types: 'PNG, JPEG or WebP',
    maxMb: 10,
  },
}

export const MEDIA_KIND_OPTIONS = Object.entries(MEDIA_KINDS).map(([value, k]) => ({
  value,
  label: k.plural,
}))

/** Every type the library accepts, for an "any kind" upload. */
export const ANY_MEDIA_ACCEPT = Object.values(MEDIA_KINDS)
  .map((k) => k.accept)
  .join(',')

/**
 * @param {number | null | undefined} bytes
 * @returns {string} e.g. "4.2 MB"
 */
export function formatBytes(bytes) {
  if (bytes == null || !Number.isFinite(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`
}

/**
 * Number of decimal places a currency uses (2 for GBP, 0 for JPY).
 * @param {string} currency
 */
export function currencyDigits(currency) {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits
  } catch {
    return 2
  }
}

/**
 * @param {number} amountMinor
 * @param {string} currency
 * @returns {string} e.g. "£499.00"
 */
export function formatMoney(amountMinor, currency) {
  const digits = currencyDigits(currency)
  const value = amountMinor / 10 ** digits
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value)
  } catch {
    return `${value.toFixed(digits)} ${currency}`
  }
}

/**
 * Minor units → the text shown in a price input ("49900" → "499.00").
 * @param {number} amountMinor
 * @param {string} currency
 */
export function minorToInput(amountMinor, currency) {
  const digits = currencyDigits(currency)
  return (amountMinor / 10 ** digits).toFixed(digits)
}

/**
 * Price input → minor units, or null when the text is not a valid amount.
 * Avoids floating point: "499.9" → 49990.
 * @param {string} text
 * @param {string} currency
 * @returns {number | null}
 */
export function inputToMinor(text, currency) {
  const digits = currencyDigits(currency)
  const trimmed = String(text).trim().replace(/,/g, '')
  const pattern = digits > 0 ? new RegExp(`^\\d+(\\.\\d{0,${digits}})?$`) : /^\d+$/
  if (!pattern.test(trimmed)) return null
  const [whole, fraction = ''] = trimmed.split('.')
  return Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0') || 0)
}

/**
 * Suggest a URL slug from a title: "Level 1 Coaching!" → "level-1-coaching".
 * @param {string} text
 */
export function slugify(text) {
  return String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/, '')
}

/** Same rule as the API. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const SLUG_MESSAGE =
  'Use lowercase letters, numbers and single hyphens, e.g. level-1-coaching'

/** Same rule as the API: en, es, pt-BR, zh-Hant. */
export const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/

/**
 * Display name of a language code, using the platform list when available.
 * @param {string} code
 * @param {{ code: string, name: string }[] | undefined} languages
 */
export function languageName(code, languages) {
  return languages?.find((l) => l.code === code)?.name ?? code.toUpperCase()
}

export const LESSON_TYPES = /** @type {const} */ ({
  video: 'Video',
  document: 'PDF',
  text: 'Text',
})

/**
 * Title of a module/lesson/course in `lang`, falling back to the fallback language.
 * @param {Record<string, { title: string }> | undefined} translations
 * @param {string} lang
 * @param {string} fallback
 * @returns {{ title: string, language: string } | null}
 */
export function pickTitle(translations, lang, fallback) {
  if (translations?.[lang]) return { title: translations[lang].title, language: lang }
  if (translations?.[fallback]) return { title: translations[fallback].title, language: fallback }
  const first = Object.entries(translations ?? {})[0]
  return first ? { title: first[1].title, language: first[0] } : null
}

/**
 * Move one item of a list up or down. Returns a new array, or null if it cannot move.
 * @template T
 * @param {T[]} list
 * @param {number} index
 * @param {-1 | 1} direction
 * @returns {T[] | null}
 */
export function moveItem(list, index, direction) {
  const target = index + direction
  if (target < 0 || target >= list.length) return null
  const next = [...list]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** Empty strings from forms become null for optional API fields. */
export const emptyToNull = (value) => {
  if (typeof value !== 'string') return value ?? null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

/**
 * "1 module", "3 modules".
 * @param {number} count
 * @param {string} singular
 * @param {string} [pluralForm]
 */
export const plural = (count, singular, pluralForm = `${singular}s`) =>
  `${count} ${count === 1 ? singular : pluralForm}`

/**
 * "2 modules · 5 lessons"
 * @param {number} modules
 * @param {number} lessons
 */
export const contentCount = (modules, lessons) =>
  `${plural(modules, 'module')} · ${plural(lessons, 'lesson')}`
