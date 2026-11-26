/**
 * Pure helpers for the Users feature.
 * @module features/users/utils
 */

/**
 * Only the fields that differ from the user's current values.
 * @param {import('@/api/types').User} user
 * @param {{ firstName: string, lastName: string, phone: string, role: string }} values
 * @returns {Record<string, string>}
 */
export function changedUserFields(user, values) {
  const original = {
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone ?? '',
    role: user.role,
  }
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => (original[key] ?? '') !== value),
  )
}

/**
 * One line about the chosen role, for the field description.
 * @param {import('@/api/types').Role[]} roles
 * @param {string} value
 * @param {string[]} allowed
 */
export function roleHint(roles, value, allowed) {
  const role = roles.find((r) => r.name === value)
  const blocked =
    roles.length > allowed.length ? ' Roles that can do more than yours are greyed out.' : ''
  if (!role) return blocked.trim() || undefined
  if (role.portal === 'app') return `Signs in to the student app.${blocked}`
  return `${role.description ?? 'Staff role.'}${blocked}`
}
