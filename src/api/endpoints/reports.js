/**
 * Reports (`/api/admin/reports/:report`, needs `reports.read`). Staff limited to assigned
 * courses get figures for those courses only.
 * @module api/endpoints/reports
 */
import { http } from '../client'

/**
 * @typedef {'enrolments' | 'progress' | 'revenue' | 'assessments' | 'retakes' | 'certificates' | 'staff'} ReportName
 */

/**
 * @typedef {object} ReportParams
 * @property {string} [from] YYYY-MM-DD (default: 30 days ago)
 * @property {string} [to] YYYY-MM-DD, inclusive (default: today)
 * @property {string} [tz] IANA time zone the dates are in
 * @property {string} [courseId]
 * @property {'day' | 'week' | 'month'} [groupBy] default depends on the range
 */

/**
 * @param {ReportName} report
 * @param {ReportParams} params
 * @returns {Promise<any>} `{ report, from, to, groupBy, courseId, limitedToAssignedCourses, summary, rows, ... }`
 */
export const getReport = (report, params) =>
  http.get(`/api/admin/reports/${report}`, { params, timeout: 60_000 }).then((r) => r.data)

/**
 * The same report as CSV (opens in Excel).
 * @param {ReportName} report
 * @param {ReportParams} params
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export const exportReport = (report, params) =>
  http
    .get(`/api/admin/reports/${report}`, {
      params: { ...params, format: 'csv' },
      timeout: 120_000,
    })
    .then((r) => ({ text: String(r.data), filename: r.headers['content-disposition'] ?? null }))
