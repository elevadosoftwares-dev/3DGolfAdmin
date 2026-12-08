/**
 * Roles and permissions (`/api/admin/roles`).
 * @module api/endpoints/roles
 */
import { http } from '../client'

/** @returns {Promise<import('../types').Role[]>} */
export const listRoles = () => http.get('/api/admin/roles').then((r) => r.data)

/** @param {string} name @returns {Promise<import('../types').Role>} */
export const getRole = (name) =>
  http.get(`/api/admin/roles/${encodeURIComponent(name)}`).then((r) => r.data)

/** Areas with access levels for the editor. @returns {Promise<import('../types').AccessCatalog>} */
export const getRoleAreas = () => http.get('/api/admin/roles/areas').then((r) => r.data)

/**
 * New staff role, empty, copied from another role, or with a permission list.
 * `409 ROLE_EXISTS` when the name is taken; `403 PERMISSION_NOT_HELD` for permissions you lack.
 * @param {{ label: string, description?: string | null, copyFrom?: string, permissions?: string[], courseScope?: 'all' | 'assigned' }} body
 * @returns {Promise<import('../types').Role>}
 */
export const createRole = (body) => http.post('/api/admin/roles', body).then((r) => r.data)

/**
 * Renames a role, changes its description or which courses it covers (the key stays).
 * @param {string} name
 * @param {{ label?: string, description?: string | null, courseScope?: 'all' | 'assigned' }} body
 * @returns {Promise<import('../types').Role>}
 */
export const updateRole = (name, body) =>
  http.patch(`/api/admin/roles/${encodeURIComponent(name)}`, body).then((r) => r.data)

/**
 * Deletes a custom role; its users move to `moveTo` (required when it has any: `409 ROLE_IN_USE`).
 * @param {string} name
 * @param {string} [moveTo]
 * @returns {Promise<{ moved: number }>}
 */
export const deleteRole = (name, moveTo) =>
  http
    .delete(`/api/admin/roles/${encodeURIComponent(name)}`, { params: moveTo ? { moveTo } : {} })
    .then((r) => r.data)

/** @returns {Promise<import('../types').Permission[]>} */
export const listPermissions = () => http.get('/api/admin/roles/permissions').then((r) => r.data)

/**
 * Replaces the role's whole permission list.
 * @param {string} name
 * @param {string[]} permissions
 * @returns {Promise<import('../types').Role>}
 */
export const setRolePermissions = (name, permissions) =>
  http
    .put(`/api/admin/roles/${encodeURIComponent(name)}/permissions`, { permissions })
    .then((r) => r.data)
