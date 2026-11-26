import { usePermission } from './usePermission'

/**
 * Render children only when the user has `permission`.
 * @param {object} props
 * @param {string} props.permission
 * @param {import('react').ReactNode} props.children
 * @param {import('react').ReactNode} [props.fallback]
 */
export function Can({ permission, children, fallback = null }) {
  return usePermission(permission) ? children : fallback
}
