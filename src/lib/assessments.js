/**
 * Assessment labels, form conversion and question validation.
 * @module lib/assessments
 */
import { z } from 'zod'
import { inputToMinor, minorToInput } from './content'

export const QUESTION_TYPES = /** @type {const} */ ({
  single: { label: 'Single answer', hint: 'One correct option (radio buttons).' },
  multiple: {
    label: 'Multiple answers',
    hint: 'One or more correct options (checkboxes). Full points only for exactly the right set.',
  },
  true_false: { label: 'True / false', hint: 'Students choose True or False.' },
  text: { label: 'Written answer', hint: 'Marked by a person. An empty answer scores 0.' },
})

export const QUESTION_TYPE_OPTIONS = Object.entries(QUESTION_TYPES).map(([value, t]) => ({
  value,
  label: t.label,
}))

export const VISIBILITY = /** @type {const} */ ({
  score: { label: 'Score only', hint: 'Score and pass/fail. No answers are shown.' },
  feedback: {
    label: 'Score and feedback',
    hint: 'Also which answers were right or wrong, explanations and marker comments. The correct options are never shown.',
  },
  answers: {
    label: 'Score and correct answers',
    hint: 'Everything, including the correct options.',
  },
  none: {
    label: 'Hidden until released',
    hint: 'Students only see that they submitted, until you release the results.',
  },
})

export const VISIBILITY_OPTIONS = Object.entries(VISIBILITY).map(([value, v]) => ({
  value,
  label: v.label,
}))

export const ASSESSMENT_STATUS_FILTERS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

export const ATTEMPT_FILTERS = [
  { value: 'pending_review', label: 'Needs grading' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'graded', label: 'Graded' },
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
]

export const ATTEMPT_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
]

/**
 * One word for where an attempt stands.
 * @param {Pick<import('@/api/types').Attempt, 'status' | 'passed'>} attempt
 * @returns {'in_progress' | 'pending_review' | 'passed' | 'failed'}
 */
export function attemptOutcome(attempt) {
  if (attempt.status === 'graded') return attempt.passed ? 'passed' : 'failed'
  return attempt.status
}

/**
 * "72.5%" (no trailing zeros), or "–" when there is no score yet.
 * @param {number | null | undefined} percent
 */
export function formatPercent(percent) {
  if (percent === null || percent === undefined) return '–'
  return `${Number(percent.toFixed(2))}%`
}

/**
 * What a student may do now, as a short sentence for admins.
 * @param {import('@/api/types').Eligibility} e
 * @param {(iso: string) => string} formatDate
 */
export function eligibilityText(e, formatDate) {
  const used = `${e.attemptsUsed} of ${e.attemptsAllowed ?? 'unlimited'} attempts used`
  switch (e.status) {
    case 'available':
      return 'Can take the first attempt.'
    case 'retake_available':
      return `Can retake now (${used})${e.feePaid ? '; retake fee paid' : e.feeWaived ? '; fee waived' : ''}.`
    case 'in_progress':
      return 'Has an attempt open.'
    case 'awaiting_grading':
      return 'Waiting for written answers to be marked.'
    case 'passed':
      return 'Has passed.'
    case 'locked':
      return 'Locked until the lessons are finished.'
    case 'no_attempts_left':
      return `No attempts left (${used}).`
    case 'waiting':
      return `Can retake from ${formatDate(e.nextAvailableAt)}.`
    case 'deadline_passed':
      return `The retake period ended ${formatDate(e.retakeDeadline)}.`
    case 'fee_required':
      return 'A retake fee is needed. Record the payment to unlock one retake.'
    case 'no_access':
      return 'No access to the course (revoked or expired).'
    case 'unavailable':
      return 'The assessment is not published.'
    default:
      return e.status
  }
}

// ---- Settings form ----------------------------------------------------------

const optionalInt = (min, max, label) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), {
      message: `${label}: enter a whole number from ${min} to ${max}, or leave empty`,
    })

export const settingsSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title').max(200),
    instructions: z.string().max(20000),
    moduleId: z.string(),
    isRequired: z.boolean(),
    unlockRule: z.enum(['always', 'after_lessons']),
    passingScore: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v) && Number(v) <= 100, 'Enter a percentage from 0 to 100'),
    timeLimitMinutes: optionalInt(1, 600, 'Time limit'),
    maxAttempts: optionalInt(1, 100, 'Attempts'),
    questionsPerAttempt: optionalInt(1, 1000, 'Questions per attempt'),
    shuffleQuestions: z.boolean(),
    shuffleOptions: z.boolean(),
    resultVisibility: z.enum(['score', 'feedback', 'answers', 'none']),
    retakeWaitHours: optionalInt(1, 8760, 'Waiting period'),
    retakeWindowDays: optionalInt(1, 3650, 'Retake period'),
    feeAmount: z.string().trim(),
    feeCurrency: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.feeAmount === '') return
    const minor = inputToMinor(v.feeAmount, v.feeCurrency)
    if (minor === null || minor < 1) {
      ctx.addIssue({ code: 'custom', path: ['feeAmount'], message: 'Enter an amount, e.g. 15.00' })
    }
  })

/** @typedef {z.infer<typeof settingsSchema>} SettingsForm */

const str = (n) => (n === null || n === undefined ? '' : String(n))

/**
 * @param {Partial<import('@/api/types').Assessment>} [a] leave out for a new assessment
 * @param {string} [defaultCurrency]
 * @returns {SettingsForm}
 */
export function settingsToForm(a = {}, defaultCurrency = 'GBP') {
  const fee = a.retake?.fee ?? null
  return {
    title: a.title ?? '',
    instructions: a.instructions ?? '',
    moduleId: a.module?.id ?? '',
    isRequired: a.isRequired ?? true,
    unlockRule: a.unlockRule ?? 'always',
    passingScore: str(a.passingScore ?? 70),
    timeLimitMinutes: str(a.timeLimitMinutes),
    maxAttempts: str(a.maxAttempts),
    questionsPerAttempt: str(a.questionsPerAttempt),
    shuffleQuestions: a.shuffleQuestions ?? false,
    shuffleOptions: a.shuffleOptions ?? false,
    resultVisibility: a.resultVisibility ?? 'score',
    retakeWaitHours: str(a.retake?.waitHours),
    retakeWindowDays: str(a.retake?.windowDays),
    feeAmount: fee ? minorToInput(fee.amountMinor, fee.currency) : '',
    feeCurrency: fee?.currency ?? defaultCurrency,
  }
}

const intOrNull = (v) => (v.trim() === '' ? null : Number(v))

/**
 * Validated form values → API settings.
 * @param {SettingsForm} f
 * @returns {import('@/api/types').AssessmentSettings}
 */
export function formToSettings(f) {
  const feeMinor = f.feeAmount.trim() === '' ? null : inputToMinor(f.feeAmount, f.feeCurrency)
  return {
    title: f.title.trim(),
    instructions: f.instructions.trim() === '' ? null : f.instructions,
    moduleId: f.moduleId || null,
    isRequired: f.isRequired,
    unlockRule: f.unlockRule,
    passingScore: Number(f.passingScore),
    timeLimitMinutes: intOrNull(f.timeLimitMinutes),
    maxAttempts: intOrNull(f.maxAttempts),
    questionsPerAttempt: intOrNull(f.questionsPerAttempt),
    shuffleQuestions: f.shuffleQuestions,
    shuffleOptions: f.shuffleOptions,
    resultVisibility: f.resultVisibility,
    retakeWaitHours: intOrNull(f.retakeWaitHours),
    retakeWindowDays: intOrNull(f.retakeWindowDays),
    retakeFee: feeMinor ? { amountMinor: feeMinor, currency: f.feeCurrency } : null,
  }
}

/** API field names → settings form fields (for server validation errors). */
export const SETTINGS_FIELD_ALIASES = {
  'retakeFee.amountMinor': 'feeAmount',
  retakeFee: 'feeAmount',
}

// ---- Question editor --------------------------------------------------------

/**
 * @typedef {object} QuestionDraft
 * @property {import('@/api/types').QuestionType} type
 * @property {string} prompt
 * @property {string} explanation
 * @property {string} points
 * @property {{ key: string, label: string, isCorrect: boolean }[]} options single / multiple
 * @property {'true' | 'false' | ''} correctAnswer true_false
 */

let keySeed = 0
/** A local key for a new option row. */
export const optionKey = () => `opt-${(keySeed += 1)}`

/**
 * @param {import('@/api/types').Question} [q]
 * @returns {QuestionDraft}
 */
export function questionToDraft(q) {
  if (!q) {
    return {
      type: 'single',
      prompt: '',
      explanation: '',
      points: '1',
      options: [
        { key: optionKey(), label: '', isCorrect: true },
        { key: optionKey(), label: '', isCorrect: false },
      ],
      correctAnswer: '',
    }
  }
  const trueOption = q.options.find((o) => o.label === 'True')
  return {
    type: q.type,
    prompt: q.prompt,
    explanation: q.explanation ?? '',
    points: String(q.points),
    options:
      q.type === 'single' || q.type === 'multiple'
        ? q.options.map((o) => ({ key: o.id, label: o.label, isCorrect: o.isCorrect }))
        : [
            { key: optionKey(), label: '', isCorrect: true },
            { key: optionKey(), label: '', isCorrect: false },
          ],
    correctAnswer: q.type === 'true_false' ? (trueOption?.isCorrect ? 'true' : 'false') : '',
  }
}

/**
 * Checks a draft the same way the API does.
 * @param {QuestionDraft} d
 * @returns {Partial<Record<'prompt' | 'points' | 'options' | 'correctAnswer', string>>}
 */
export function validateQuestion(d) {
  /** @type {Partial<Record<'prompt' | 'points' | 'options' | 'correctAnswer', string>>} */
  const errors = {}
  if (!d.prompt.trim()) errors.prompt = 'Enter the question'
  else if (d.prompt.length > 10000) errors.prompt = 'At most 10,000 characters'
  const points = Number(d.points)
  if (!/^\d+$/.test(d.points.trim()) || points < 1 || points > 100) {
    errors.points = 'Enter 1 to 100 points'
  }
  if (d.type === 'true_false' && !d.correctAnswer) errors.correctAnswer = 'Choose True or False'
  if (d.type === 'single' || d.type === 'multiple') {
    const filled = d.options.filter((o) => o.label.trim())
    const correct = filled.filter((o) => o.isCorrect).length
    const labels = filled.map((o) => o.label.trim().toLowerCase())
    if (filled.length < 2) errors.options = 'Add at least two options'
    else if (d.options.length > 20) errors.options = 'At most 20 options'
    else if (new Set(labels).size !== labels.length)
      errors.options = 'Options must be different from each other'
    else if (d.type === 'single' && correct !== 1)
      errors.options = 'Mark exactly one option as correct'
    else if (d.type === 'multiple' && correct < 1)
      errors.options = 'Mark at least one option as correct'
  }
  return errors
}

/**
 * Valid draft → API body. Empty option rows are dropped.
 * @param {QuestionDraft} d
 * @returns {import('@/api/types').QuestionInput}
 */
export function draftToInput(d) {
  const body = {
    type: d.type,
    prompt: d.prompt.trim(),
    explanation: d.explanation.trim() === '' ? null : d.explanation.trim(),
    points: Number(d.points),
  }
  if (d.type === 'true_false') return { ...body, correctAnswer: d.correctAnswer === 'true' }
  if (d.type === 'text') return body
  return {
    ...body,
    options: d.options
      .filter((o) => o.label.trim())
      .map((o) => ({ label: o.label.trim(), isCorrect: o.isCorrect })),
  }
}

/**
 * Plain-text preview of a Markdown prompt for lists.
 * @param {string} markdown
 * @param {number} [max]
 */
export function promptPreview(markdown, max = 140) {
  const text = markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
