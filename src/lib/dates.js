/**
 * Date helpers. The API sends UTC ISO strings; we display them in the user's
 * `preferences.timezone`. Use `useDateFormatter()` in components.
 * @module lib/dates
 */

const formatterCache = new Map()

/**
 * @param {string} timeZone
 * @param {Intl.DateTimeFormatOptions} options
 * @returns {Intl.DateTimeFormat}
 */
function getFormatter(timeZone, options) {
  const key = `${timeZone}|${JSON.stringify(options)}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(undefined, { ...options, timeZone })
    } catch {
      formatter = new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' })
    }
    formatterCache.set(key, formatter)
  }
  return formatter
}

export const DATE_TIME = /** @type {const} */ ({ dateStyle: 'medium', timeStyle: 'short' })
export const DATE_ONLY = /** @type {const} */ ({ dateStyle: 'medium' })

/**
 * Format a UTC ISO timestamp in a time zone.
 * @param {string | null | undefined} iso
 * @param {string} timeZone IANA zone
 * @param {Intl.DateTimeFormatOptions} [options]
 * @returns {string} empty string for null/invalid input
 */
export function formatDate(iso, timeZone, options = DATE_TIME) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return getFormatter(timeZone || 'UTC', options).format(date)
}

/**
 * Relative time, e.g. "5 minutes ago".
 * @param {string | null | undefined} iso
 * @param {Date} [now]
 * @returns {string}
 */
export function formatRelative(iso, now = new Date()) {
  if (!iso) return ''
  const diffSeconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const abs = Math.abs(diffSeconds)
  if (abs < 60) return rtf.format(diffSeconds, 'second')
  if (abs < 3600) return rtf.format(Math.round(diffSeconds / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diffSeconds / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSeconds / 86400), 'day')
  if (abs < 86400 * 365) return rtf.format(Math.round(diffSeconds / (86400 * 30)), 'month')
  return rtf.format(Math.round(diffSeconds / (86400 * 365)), 'year')
}

/**
 * Offset of a time zone from UTC at an instant, in minutes (e.g. +330 for Asia/Kolkata).
 * @param {number} epochMs
 * @param {string} timeZone
 * @returns {number}
 */
export function getTimeZoneOffsetMinutes(epochMs, timeZone) {
  const parts = getFormatter(timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(epochMs))
  const get = (type) => Number(parts.find((p) => p.type === type)?.value)
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  )
  return Math.round((asUtc - Math.floor(epochMs / 1000) * 1000) / 60000)
}

/** @param {number} minutes */
function formatOffset(minutes) {
  const sign = minutes >= 0 ? '+' : '-'
  const abs = Math.abs(minutes)
  const hh = String(Math.floor(abs / 60)).padStart(2, '0')
  const mm = String(abs % 60).padStart(2, '0')
  return `${sign}${hh}:${mm}`
}

/**
 * The start of a calendar day in a time zone, as an ISO string with offset.
 * `zonedStartOfDayISO('2026-11-01', 'Asia/Kolkata')` → `2026-11-01T00:00:00+05:30`.
 * @param {string} ymd `YYYY-MM-DD`
 * @param {string} timeZone
 * @param {number} [addDays] days to add first (use 1 for an exclusive "to" bound)
 * @returns {string | undefined} undefined for invalid input
 */
export function zonedStartOfDayISO(ymd, timeZone, addDays = 0) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '')
  if (!match) return undefined
  const localMidnight = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + addDays)
  // Two passes handle days where the offset changes (DST).
  let offset = getTimeZoneOffsetMinutes(localMidnight, timeZone)
  offset = getTimeZoneOffsetMinutes(localMidnight - offset * 60000, timeZone)
  const d = new Date(localMidnight)
  const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
  return `${date}T00:00:00${formatOffset(offset)}`
}

/**
 * All IANA time zones the browser knows, with UTC first.
 * @returns {string[]}
 */
export function listTimeZones() {
  let zones = []
  try {
    zones = Intl.supportedValuesOf('timeZone')
  } catch {
    zones = []
  }
  return ['UTC', ...zones.filter((z) => z !== 'UTC')]
}

/**
 * Label like "Asia/Kolkata (UTC+05:30)".
 * @param {string} timeZone
 * @returns {string}
 */
export function timeZoneLabel(timeZone) {
  try {
    return `${timeZone.replaceAll('_', ' ')} (UTC${formatOffset(getTimeZoneOffsetMinutes(Date.now(), timeZone))})`
  } catch {
    return timeZone
  }
}
