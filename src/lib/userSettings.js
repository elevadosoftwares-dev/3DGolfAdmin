/**
 * Wording for a user's own settings as staff see them (Users → user → Settings).
 * @module lib/userSettings
 */

/** What each email setting is called in the student app. */
export const EMAIL_SETTING_LABELS = {
  emailCourseUpdates: 'Course updates',
  emailAssessmentReminders: 'Assessment reminders',
  emailCertificationNotices: 'Certification notices',
}

/**
 * State of one consent (terms, privacy policy or marketing).
 * Terms and privacy policy are "outdated" when accepted at an older version than the current one.
 * @param {{ granted: boolean, version: string | null } | undefined} item latest record
 * @param {string | null} [currentVersion] current version (terms, privacy policy)
 * @returns {{ state: 'accepted' | 'outdated' | 'declined' | 'none', label: string }}
 */
export function consentState(item, currentVersion = null) {
  if (!item) return { state: 'none', label: 'No answer recorded' }
  if (!item.granted) return { state: 'declined', label: 'No' }
  if (currentVersion && item.version && item.version !== currentVersion) {
    return {
      state: 'outdated',
      label: `Accepted version ${item.version} (current is ${currentVersion})`,
    }
  }
  return { state: 'accepted', label: item.version ? `Accepted version ${item.version}` : 'Yes' }
}

/**
 * The time right now in a time zone, e.g. "Mon 14:05", or null for an unknown zone.
 * @param {string} timeZone IANA name
 * @param {Date} [now]
 */
export function localTimeIn(timeZone, now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(now)
  } catch {
    return null
  }
}
