/**
 * Build `/login?next=…&reason=…`.
 * @param {string | null} next page to return to after login
 * @param {string | null} reason `session` or `inactive` shows a message on the login page
 * @returns {string}
 */
export function loginUrl(next, reason) {
  const params = new URLSearchParams()
  if (next && next !== '/') params.set('next', next)
  if (reason === 'session' || reason === 'inactive') params.set('reason', reason)
  const query = params.toString()
  return `/login${query ? `?${query}` : ''}`
}

/**
 * Only allow same-app relative paths, to avoid open redirects.
 * @param {string | null} next
 * @returns {string}
 */
export function safeNext(next) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/'
  if (next.startsWith('/login')) return '/'
  return next
}
