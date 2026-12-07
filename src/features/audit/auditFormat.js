/**
 * Display helpers for audit log entries.
 * @module features/audit/auditFormat
 */

const ACTION_LABELS = {
  'user.invited': 'User invited',
  'user.updated': 'User updated',
  'user.activated': 'User activated',
  'user.deactivated': 'User deactivated',
  'user.invitation_resent': 'Invitation resent',
  'user.invitation_accepted': 'Invitation accepted',
  'user.password_reset_sent': 'Password reset sent',
  'user.password_reset': 'Password reset',
  'user.password_changed': 'Password changed',
  'user.email_changed': 'Email changed',
  'user.sessions_revoked': 'Signed out everywhere',
  'role.permissions_updated': 'Role permissions updated',
  'role.created': 'Role created',
  'role.updated': 'Role renamed',
  'role.deleted': 'Role deleted',
  'media.uploaded': 'File uploaded',
  'media.updated': 'File renamed',
  'media.moved': 'File moved',
  'media.deleted': 'File deleted',
  'media.folder_created': 'Folder created',
  'media.folder_renamed': 'Folder renamed',
  'media.folder_deleted': 'Folder deleted',
  'order.created': 'Order started',
  'order.paid': 'Order paid',
  'order.refund_requested': 'Refund requested',
  'order.refunded': 'Order refunded',
  'coupon.created': 'Coupon created',
  'coupon.updated': 'Coupon updated',
  'coupon.deleted': 'Coupon deleted',
  'enrolment.purchased': 'Enrolled by purchase',
  'enrolment.extended': 'Access extended by purchase',
  'enrolment.reactivated': 'Access restored by purchase',
  'session.refresh_token_reuse': 'Refresh token reused (session ended)',
}

/**
 * "user.password_reset_sent" → "Password reset sent". Unknown actions get a generic label.
 * @param {string} action
 * @returns {string}
 */
export function actionLabel(action) {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action]
  const [entity, verb = ''] = action.split('.')
  const text = `${entity} ${verb.replaceAll('_', ' ')}`.trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * One row per changed key, combining `before` and `after`.
 * @param {Record<string, unknown> | null} before
 * @param {Record<string, unknown> | null} after
 * @returns {{ key: string, before: unknown, after: unknown }[]}
 */
export function diffRows(before, after) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])]
  return keys.map((key) => ({ key, before: before?.[key], after: after?.[key] }))
}

/**
 * Show any JSON value compactly.
 * @param {unknown} value
 * @returns {string}
 */
export function formatValue(value) {
  if (value === undefined) return '—'
  if (value === null) return 'empty'
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'none'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/**
 * For arrays (e.g. role permissions), what was added and removed.
 * @param {unknown} before
 * @param {unknown} after
 * @returns {{ added: string[], removed: string[] } | null}
 */
export function arrayChanges(before, after) {
  if (!Array.isArray(before) && !Array.isArray(after)) return null
  const b = new Set(Array.isArray(before) ? before.map(String) : [])
  const a = new Set(Array.isArray(after) ? after.map(String) : [])
  return {
    added: [...a].filter((x) => !b.has(x)),
    removed: [...b].filter((x) => !a.has(x)),
  }
}
