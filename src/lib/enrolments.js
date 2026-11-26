/**
 * Enrolment display and date helpers.
 * @module lib/enrolments
 */
import { getTimeZoneOffsetMinutes, zonedStartOfDayISO } from './dates'

/** Status filter options (`completed` and `in_progress` are filters, not stored states). */
export const ENROLMENT_FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'in_progress', label: 'Active, not finished' },
  { value: 'completed', label: 'Completed' },
  { value: 'expired', label: 'Expired' },
  { value: 'revoked', label: 'Revoked' },
]

export const ENROLMENT_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'expiresSoon', label: 'Expiring soonest' },
  { value: 'lastActive', label: 'Recently active' },
  { value: 'student', label: 'Student name' },
]

/** Quick choices for how long access lasts. */
export const EXPIRY_CHOICES = [
  { value: 'course', label: 'Course default' },
  { value: 'date', label: 'Until a date' },
  { value: 'never', label: 'No expiry' },
]

/**
 * Today's date (`YYYY-MM-DD`) in a time zone.
 * @param {string} timeZone
 * @param {Date} [now]
 * @returns {string}
 */
export function todayInZone(timeZone, now = new Date()) {
  const local = new Date(now.getTime() + getTimeZoneOffsetMinutes(now.getTime(), timeZone) * 60000)
  return local.toISOString().slice(0, 10)
}

/**
 * Adds days to a `YYYY-MM-DD` date.
 * @param {string} ymd
 * @param {number} days
 * @returns {string}
 */
export function addDaysToDate(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/**
 * Access "until" a calendar day means until the end of it in the admin's time zone:
 * the last second before the next local midnight, as a UTC ISO string.
 * @param {string} ymd `YYYY-MM-DD`
 * @param {string} timeZone
 * @returns {string | undefined} undefined for invalid input
 */
export function endOfDayISO(ymd, timeZone) {
  const nextMidnight = zonedStartOfDayISO(ymd, timeZone, 1)
  if (!nextMidnight) return undefined
  return new Date(new Date(nextMidnight).getTime() - 1000).toISOString()
}

/**
 * The date part (`YYYY-MM-DD`) of a timestamp in a time zone, for date inputs.
 * @param {string | null | undefined} iso
 * @param {string} timeZone
 * @returns {string}
 */
export function dateInZone(iso, timeZone) {
  if (!iso) return ''
  return todayInZone(timeZone, new Date(iso))
}

/**
 * The date an enrolment would expire with the course default, for display.
 * @param {number | null | undefined} accessDurationDays
 * @param {Date} [now]
 * @returns {string | null} ISO string, or null for no expiry
 */
export function defaultExpiry(accessDurationDays, now = new Date()) {
  if (!accessDurationDays) return null
  return new Date(now.getTime() + accessDurationDays * 86_400_000).toISOString()
}

/**
 * Days until `iso` (negative when past), rounded towards "less time left".
 * @param {string | null | undefined} iso
 * @param {Date} [now]
 * @returns {number | null}
 */
export function daysLeft(iso, now = new Date()) {
  if (!iso) return null
  return Math.floor((new Date(iso).getTime() - now.getTime()) / 86_400_000)
}

/**
 * @param {{ firstName?: string | null, lastName?: string | null, email?: string } | null | undefined} person
 * @returns {string}
 */
export function personName(person) {
  const name = [person?.firstName, person?.lastName].filter(Boolean).join(' ')
  return name || person?.email || 'Unknown'
}
