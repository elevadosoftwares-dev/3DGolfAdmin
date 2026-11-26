/**
 * Helpers for the student course player and assessment pages. Pure, so they are unit tested.
 * @module features/student/learn
 */

/**
 * Seconds as a clock: `14:05`, or `1:02:03` from an hour up.
 * @param {number} seconds
 */
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/**
 * Time left in words for screen readers and the timer label: "14 minutes left".
 * @param {number} seconds
 */
export function timeLeftText(seconds) {
  if (seconds <= 0) return 'Time is up'
  if (seconds < 60) return `${Math.ceil(seconds)} seconds left`
  const minutes = Math.ceil(seconds / 60)
  return minutes === 1 ? '1 minute left' : `${minutes} minutes left`
}

/**
 * The button an assessment shows for its eligibility, or null when it can't be started.
 * @param {{ status: string, canStart: boolean } | null | undefined} e
 * @returns {{ label: string } | null}
 */
export function assessmentAction(e) {
  if (!e) return null
  if (e.status === 'in_progress') return { label: 'Continue attempt' }
  if (!e.canStart) return null
  if (e.status === 'retake_available') return { label: 'Retake' }
  return { label: 'Start' }
}

/**
 * Places each assessment after its module; ones without a known module go at the end.
 * @template {{ moduleId: string | null }} A
 * @param {{ id: string }[]} modules
 * @param {A[]} assessments
 * @returns {{ byModule: Map<string, A[]>, end: A[] }}
 */
export function placeAssessments(modules, assessments) {
  const ids = new Set(modules.map((m) => m.id))
  const byModule = new Map()
  const end = []
  for (const a of assessments) {
    if (a.moduleId && ids.has(a.moduleId)) {
      if (!byModule.has(a.moduleId)) byModule.set(a.moduleId, [])
      byModule.get(a.moduleId).push(a)
    } else end.push(a)
  }
  return { byModule, end }
}

/**
 * Whether a question has an answer worth sending.
 * @param {{ optionIds?: string[], text?: string | null } | null | undefined} answer
 */
export function isAnswered(answer) {
  if (!answer) return false
  return (answer.optionIds?.length ?? 0) > 0 || Boolean(answer.text?.trim())
}

/**
 * Whether a watched position should be saved: every `step` seconds of change, or at the end.
 * @param {number} position seconds watched now
 * @param {number | null} lastSaved last position sent, null if none yet
 * @param {number} duration video length in seconds
 * @param {number} [step]
 */
export function shouldSavePosition(position, lastSaved, duration, step = 15) {
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return false
  if (lastSaved === null) return position >= 1
  if (duration - position < 1 && Math.abs(position - lastSaved) >= 1) return true
  return Math.abs(position - lastSaved) >= step
}

/**
 * Score line of a result: "64% · 7 of 11 points".
 * @param {{ scorePercent: number, scorePoints: number, maxPoints: number }} r
 */
export function scoreText(r) {
  const percent = Number.isInteger(r.scorePercent) ? r.scorePercent : r.scorePercent.toFixed(1)
  return `${percent}% · ${r.scorePoints} of ${r.maxPoints} point${r.maxPoints === 1 ? '' : 's'}`
}

/** @type {Record<string, string>} */
export const ATTEMPT_STATUS = {
  in_progress: 'In progress',
  pending_review: 'Being marked',
  graded: 'Marked',
}
