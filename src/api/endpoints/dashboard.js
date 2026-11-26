/**
 * Dashboard figures (`/api/admin/dashboard`). Sections the viewer may not see are `null`.
 * @module api/endpoints/dashboard
 */
import { http } from '../client'

/**
 * @param {{ days: 7 | 30 | 90, tz: string }} params
 * @returns {Promise<import('../types').Dashboard>}
 */
export const getDashboard = (params) =>
  http.get('/api/admin/dashboard', { params }).then((r) => r.data)
