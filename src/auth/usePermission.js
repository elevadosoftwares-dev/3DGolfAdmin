import { hasPermission, isAdmin } from '@/lib/permissions'
import { useMe } from './authContext'

/**
 * Whether the logged-in user has a permission. An empty key means "any logged-in user".
 * @param {string | null | undefined} key e.g. `users.manage`
 * @returns {boolean}
 */
export function usePermission(key) {
  return hasPermission(useMe(), key)
}

/** @returns {boolean} whether the logged-in user is an admin */
export function useIsAdmin() {
  return isAdmin(useMe())
}
