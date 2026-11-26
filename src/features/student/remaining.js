/**
 * What a student has left on a course: days of access, lessons and assessments.
 * Pure functions, so they can be unit tested.
 * @module features/student/remaining
 */

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Whole days of access left, counting part of a day as a day. `null` means no expiry.
 * @param {string | null} expiresAt
 * @param {Date} [now]
 * @returns {number | null} 0 once access has ended
 */
export function daysLeft(expiresAt, now = new Date()) {
  if (!expiresAt) return null
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / DAY_MS))
}

/**
 * The access line of a course card.
 * @param {{ status: string, expiresAt: string | null }} course
 * @param {(iso: string) => string} formatDay
 * @param {Date} [now]
 * @returns {{ value: string, detail: string, ended: boolean, soon: boolean }}
 */
export function accessSummary(course, formatDay, now = new Date()) {
  const days = daysLeft(course.expiresAt, now)
  if (days === null)
    return { value: 'No expiry', detail: 'Access does not end', ended: false, soon: false }
  if (course.status === 'expired' || days === 0) {
    return {
      value: 'Ended',
      detail: `Access ended ${formatDay(course.expiresAt)}`,
      ended: true,
      soon: false,
    }
  }
  return {
    value: days === 1 ? '1 day left' : `${days} days left`,
    detail: `Until ${formatDay(course.expiresAt)}`,
    ended: false,
    soon: days <= 14,
  }
}

/**
 * @param {{ completedLessons: number, totalLessons: number, percent: number }} progress
 * @returns {{ value: string, detail: string, left: number }}
 */
export function lessonsSummary(progress) {
  const left = Math.max(0, progress.totalLessons - progress.completedLessons)
  return {
    value: left === 0 ? 'All done' : left === 1 ? '1 lesson left' : `${left} lessons left`,
    detail: `${progress.completedLessons} of ${progress.totalLessons} complete`,
    left,
  }
}

/**
 * Required assessments count towards completing the course; optional ones don't.
 * @param {{ isRequired: boolean, eligibility: { status: string } }[]} assessments
 * @returns {{ value: string, detail: string, left: number }}
 */
export function assessmentsSummary(assessments) {
  const required = assessments.filter((a) => a.isRequired)
  const left = required.filter((a) => a.eligibility.status !== 'passed').length
  if (assessments.length === 0) return { value: 'None', detail: 'No assessments yet', left: 0 }
  if (required.length === 0) {
    return { value: 'None required', detail: `${assessments.length} optional`, left: 0 }
  }
  return {
    value: left === 0 ? 'All passed' : left === 1 ? '1 to pass' : `${left} to pass`,
    detail: `${required.length - left} of ${required.length} required passed`,
    left,
  }
}

/**
 * @param {{ attemptsUsed: number, attemptsAllowed: number | null }} e eligibility
 * @returns {string}
 */
export function attemptsLeftText(e) {
  if (e.attemptsAllowed === null || e.attemptsAllowed === undefined) {
    return e.attemptsUsed ? `${e.attemptsUsed} used · no limit` : 'No attempt limit'
  }
  const left = Math.max(0, e.attemptsAllowed - e.attemptsUsed)
  return `${left} of ${e.attemptsAllowed} attempt${e.attemptsAllowed === 1 ? '' : 's'} left`
}

/**
 * Where the student stands on one assessment, in their words.
 * @param {{ status: string, nextAvailableAt?: string | null, retakeDeadline?: string | null }} e
 * @param {(iso: string) => string} formatDay
 * @returns {string}
 */
export function eligibilityForStudent(e, formatDay) {
  switch (e.status) {
    case 'available':
      return 'Ready to start'
    case 'retake_available':
      return e.feePaid ? 'You can retake it now (retake fee paid)' : 'You can retake it now'
    case 'in_progress':
      return 'You have an attempt open'
    case 'awaiting_grading':
      return 'Your answers are being marked'
    case 'passed':
      return 'Passed'
    case 'locked':
      return 'Opens when you finish the lessons'
    case 'no_attempts_left':
      return 'No attempts left. Contact 3D Golf for help'
    case 'waiting':
      return `You can retake it from ${formatDay(e.nextAvailableAt)}`
    case 'deadline_passed':
      return `The retake period ended ${formatDay(e.retakeDeadline)}`
    case 'fee_required':
      return 'A retake fee is needed. Pay 3D Golf to unlock your retake'
    case 'no_access':
      return 'Your access to this course has ended'
    default:
      return 'Not open at the moment'
  }
}
