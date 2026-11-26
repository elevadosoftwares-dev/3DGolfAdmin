/**
 * Certificate labels and small helpers shared by the admin and student screens.
 * @module lib/certificates
 */

/** Register status, as staff see it. */
export const CERTIFICATE_STATUS = {
  active: 'Valid',
  expired: 'Expired',
  revoked: 'Revoked',
  superseded: 'Replaced',
}

export const ISSUE_TYPE = {
  automatic: 'Automatic',
  manual: 'Issued by staff',
  reissue: 'Reissue',
}

const options = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }))

export const CERTIFICATE_FILTERS = {
  status: options(CERTIFICATE_STATUS),
  issueType: options(ISSUE_TYPE),
  override: [
    { value: 'true', label: 'Overrides only' },
    { value: 'false', label: 'No overrides' },
  ],
  renewal: [{ value: 'requested', label: 'Renewal requested' }],
  sort: [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'expiring', label: 'Expiring soonest' },
  ],
}

/** What a student still needs, for staff. Keys match the API's `eligibility.missing`. */
export const MISSING_TEXT = {
  certificates_off: 'Certificates are switched off for this course',
  access_revoked: 'Access to the course was revoked',
  lessons: 'Has not finished every lesson',
  assessments: 'Has not passed every required assessment',
}

/**
 * Validity choices for the course settings. `''` means the certificate never expires.
 * Any other whole number of months is accepted too (see `parseMonths`).
 */
export const VALIDITY_CHOICES = [
  { value: '', label: 'Never expires' },
  { value: '12', label: '1 year' },
  { value: '24', label: '2 years' },
  { value: '36', label: '3 years' },
  { value: '60', label: '5 years' },
]

/**
 * Months typed by staff; null for "never". Returns `undefined` when invalid.
 * @param {string} text
 * @returns {number | null | undefined}
 */
export function parseMonths(text) {
  const trimmed = String(text ?? '').trim()
  if (trimmed === '') return null
  if (!/^\d+$/.test(trimmed)) return undefined
  const n = Number(trimmed)
  return n >= 1 && n <= 600 ? n : undefined
}

/**
 * "2 years", "18 months", "Never expires".
 * @param {number | null | undefined} months
 */
export function validityText(months) {
  if (!months) return 'Never expires'
  if (months % 12 === 0) {
    const years = months / 12
    return `${years} year${years === 1 ? '' : 's'}`
  }
  return `${months} month${months === 1 ? '' : 's'}`
}

/** Certificate numbers look like `3DG-7K2M-QX9P`. */
export const CERTIFICATE_NUMBER = /^3DG-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/

/**
 * Tidies a number typed or pasted by someone checking a certificate: upper case, no
 * spaces, dashes added back if left out.
 * @param {string} text
 */
export function normaliseCertificateNumber(text) {
  const raw = String(text ?? '')
    .toUpperCase()
    .replace(/[\s‐-―]/g, (ch) => (/\s/.test(ch) ? '' : '-'))
  const bare = raw.replace(/-/g, '')
  if (/^3DG[2-9A-HJKMNP-Z]{8}$/.test(bare)) return `3DG-${bare.slice(3, 7)}-${bare.slice(7)}`
  return raw
}

/** Whether the certificate can still be reissued or revoked (valid or expired). */
export const isCurrent = (status) => status === 'active' || status === 'expired'
