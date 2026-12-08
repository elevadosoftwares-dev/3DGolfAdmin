/**
 * Report names, date ranges and number formats for the Reports page.
 * @module lib/reports
 */
import { addDaysToDate } from './enrolments'

/** @type {{ value: import('@/api/endpoints/reports').ReportName, label: string, description: string }[]} */
export const REPORT_TABS = [
  {
    value: 'enrolments',
    label: 'Enrolments',
    description: 'Sign-ups, new enrolments and course completions over time, by course.',
  },
  {
    value: 'progress',
    label: 'Progress',
    description:
      'How far students with access have got. Choose a course to see every student’s progress.',
  },
  {
    value: 'revenue',
    label: 'Revenue',
    description: 'Money received (voided payments left out), by course, method and currency.',
  },
  {
    value: 'assessments',
    label: 'Assessments',
    description: 'Attempts submitted in the period, pass rates and average scores.',
  },
  {
    value: 'retakes',
    label: 'Retakes',
    description:
      'Retakes started in the period, and students whose retake deadline has passed without a pass.',
  },
  {
    value: 'certificates',
    label: 'Certificates',
    description: 'Certificates issued and revoked in the period.',
  },
  {
    value: 'staff',
    label: 'Staff activity',
    description: 'What each staff member did in the period: changes, grading and support replies.',
  },
]

/**
 * Quick date ranges ending today, in the viewer's time zone.
 * @param {string} today YYYY-MM-DD
 */
export function quickRanges(today) {
  return [
    { label: 'Last 7 days', from: addDaysToDate(today, -6), to: today },
    { label: 'Last 30 days', from: addDaysToDate(today, -29), to: today },
    { label: 'Last 90 days', from: addDaysToDate(today, -89), to: today },
    { label: 'This year', from: `${today.slice(0, 4)}-01-01`, to: today },
    { label: 'Last 12 months', from: addDaysToDate(today, -364), to: today },
  ]
}

/** "53.3%" or an en dash when there is nothing to compare. */
export const formatRate = (value) =>
  value === null || value === undefined ? '–' : `${Number(value).toLocaleString('en-GB')}%`

/** Whole numbers with thousands separators. */
export const formatCount = (value) =>
  value === null || value === undefined ? '–' : Number(value).toLocaleString('en-GB')

const periodFormats = {
  day: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
  week: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
  month: new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
}

/**
 * Label of one period of a series: "8 Dec", "w/c 1 Dec" or "Dec 2026".
 * @param {string} ymd first day of the period
 * @param {'day' | 'week' | 'month'} groupBy
 */
export function formatPeriod(ymd, groupBy) {
  const text = periodFormats[groupBy].format(new Date(`${ymd}T00:00:00Z`))
  return groupBy === 'week' ? `w/c ${text}` : text
}

/** Column names for the chart's table and aria label. */
export const PERIOD_NAME = {
  day: ['Day', 'days'],
  week: ['Week', 'weeks'],
  month: ['Month', 'months'],
}

/**
 * The currency with the most money in the revenue summary (shown in the chart).
 * @param {{ currency: string, totalMinor: number }[]} summary
 */
export function mainCurrency(summary) {
  return [...summary].sort((a, b) => b.totalMinor - a.totalMinor)[0]?.currency ?? null
}

/** Payment methods as staff see them. */
export const METHOD_LABEL = {
  online: 'Online (card)',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  card: 'Card (in person)',
  cheque: 'Cheque',
  complimentary: 'Complimentary',
  other: 'Other',
}
