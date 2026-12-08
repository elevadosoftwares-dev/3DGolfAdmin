/**
 * Permission helpers. The API enforces permissions; these only decide what to show.
 * @module lib/permissions
 */

export const Permissions = Object.freeze({
  USERS_READ: 'users.read',
  USERS_MANAGE: 'users.manage',
  ROLES_MANAGE: 'roles.manage',
  AUDIT_READ: 'audit.read',
  COURSES_READ: 'courses.read',
  COURSES_MANAGE: 'courses.manage',
  COURSES_PUBLISH: 'courses.publish',
  LANGUAGES_MANAGE: 'languages.manage',
  PAGES_MANAGE: 'pages.manage',
  ENROLMENTS_READ: 'enrolments.read',
  ENROLMENTS_MANAGE: 'enrolments.manage',
  ASSESSMENTS_READ: 'assessments.read',
  ASSESSMENTS_MANAGE: 'assessments.manage',
  ASSESSMENTS_GRADE: 'assessments.grade',
  RETAKES_OVERRIDE: 'retakes.override',
  PAYMENTS_READ: 'payments.read',
  PAYMENTS_MANAGE: 'payments.manage',
  CERTIFICATES_READ: 'certificates.read',
  CERTIFICATES_TEMPLATES: 'certificates.templates',
  CERTIFICATES_ISSUE: 'certificates.issue',
  CERTIFICATES_REVOKE: 'certificates.revoke',
  NOTIFICATIONS_READ: 'notifications.read',
  NOTIFICATIONS_MANAGE: 'notifications.manage',
  ANNOUNCEMENTS_MANAGE: 'announcements.manage',
  REPORTS_READ: 'reports.read',
  SUPPORT_MANAGE: 'support.manage',
})

/** Display name of a role: the label from the API, or the key tidied up. */
export function roleLabel(role, label) {
  if (label) return label
  if (!role) return ''
  return role.charAt(0).toUpperCase() + role.slice(1).replace(/_/g, ' ')
}

/**
 * @param {Pick<import('@/api/types').Me, 'permissions'> | null | undefined} me
 * @param {string | null | undefined} key permission key; empty means "everyone"
 * @returns {boolean}
 */
export function hasPermission(me, key) {
  if (!key) return Boolean(me)
  return Boolean(me?.permissions?.includes(key))
}

/**
 * @param {Pick<import('@/api/types').Me, 'role'> | null | undefined} me
 * @returns {boolean}
 */
export function isAdmin(me) {
  return me?.role === 'admin'
}

/**
 * Whether a role can do anything `me` can't. Mirrors the API rule that staff who aren't
 * admins may only give, or manage accounts with, roles no stronger than their own.
 * @param {import('@/api/types').Me | null | undefined} me
 * @param {Pick<import('@/api/types').Role, 'name' | 'permissions' | 'fullAccess'>} role
 */
export function isRoleWithinMine(me, role) {
  if (isAdmin(me)) return true
  if (!me || role.fullAccess || role.name === 'admin') return false
  if (role.name === me.role) return true
  return role.permissions.every((k) => me.permissions?.includes(k))
}

/**
 * Whether `me` may change `target`: needs `users.manage`, only admins can manage admins,
 * and (when the roles are known) the target's role can't be stronger than `me`'s.
 * @param {import('@/api/types').Me | null | undefined} me
 * @param {Pick<import('@/api/types').User, 'role'> | null | undefined} target
 * @param {import('@/api/types').Role[]} [roles]
 * @returns {boolean}
 */
export function canManageUser(me, target, roles) {
  if (!target || !hasPermission(me, Permissions.USERS_MANAGE)) return false
  if (target.role === 'admin') return isAdmin(me)
  const role = roles?.find((r) => r.name === target.role)
  return role ? isRoleWithinMine(me, role) : true
}

/**
 * Roles `me` may give when inviting or editing. Only admins can give admin; others only
 * roles no stronger than their own.
 * @param {import('@/api/types').Me | null | undefined} me
 * @param {import('@/api/types').Role[]} roles
 * @returns {import('@/api/types').Role[]}
 */
export function assignableRoles(me, roles) {
  return roles.filter((r) => isRoleWithinMine(me, r))
}

/**
 * Group permissions by key prefix (`users.read` → `users`), keeping API order within groups.
 * @template {{ key: string }} T
 * @param {T[]} permissions
 * @returns {{ group: string, items: T[] }[]} groups sorted by name
 */
export function groupPermissions(permissions) {
  const groups = new Map()
  for (const permission of permissions) {
    const group = permission.key.split('.')[0]
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(permission)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, items]) => ({ group, items }))
}
