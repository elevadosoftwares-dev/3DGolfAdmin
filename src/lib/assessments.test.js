import { describe, expect, it } from 'vitest'
import {
  attemptOutcome,
  draftToInput,
  eligibilityText,
  formatPercent,
  formToSettings,
  promptPreview,
  questionToDraft,
  settingsSchema,
  settingsToForm,
  validateQuestion,
} from './assessments'

describe('settings form', () => {
  it('round-trips an assessment', () => {
    const assessment = {
      title: 'Grip quiz',
      instructions: null,
      module: { id: 'm1', title: 'Grip' },
      isRequired: false,
      unlockRule: 'after_lessons',
      passingScore: 60,
      timeLimitMinutes: 15,
      maxAttempts: null,
      questionsPerAttempt: 5,
      shuffleQuestions: true,
      shuffleOptions: false,
      resultVisibility: 'feedback',
      retake: { waitHours: 24, windowDays: null, fee: { amountMinor: 1500, currency: 'GBP' } },
    }
    const form = settingsToForm(assessment)
    expect(form.feeAmount).toBe('15.00')
    expect(form.maxAttempts).toBe('')
    expect(settingsSchema.safeParse(form).success).toBe(true)
    expect(formToSettings(form)).toEqual({
      title: 'Grip quiz',
      instructions: null,
      moduleId: 'm1',
      isRequired: false,
      unlockRule: 'after_lessons',
      passingScore: 60,
      timeLimitMinutes: 15,
      maxAttempts: null,
      questionsPerAttempt: 5,
      shuffleQuestions: true,
      shuffleOptions: false,
      resultVisibility: 'feedback',
      retakeWaitHours: 24,
      retakeWindowDays: null,
      retakeFee: { amountMinor: 1500, currency: 'GBP' },
    })
  })

  it('uses defaults for a new assessment', () => {
    const form = settingsToForm()
    expect(form.passingScore).toBe('70')
    expect(form.isRequired).toBe(true)
    expect(formToSettings({ ...form, title: 'x' }).retakeFee).toBeNull()
  })

  it('rejects out-of-range numbers and bad fees', () => {
    const base = { ...settingsToForm(), title: 'x' }
    const issues = (patch) =>
      settingsSchema.safeParse({ ...base, ...patch }).error?.issues.map((i) => i.path[0]) ?? []
    expect(issues({ passingScore: '101' })).toEqual(['passingScore'])
    expect(issues({ timeLimitMinutes: '0' })).toEqual(['timeLimitMinutes'])
    expect(issues({ maxAttempts: '2.5' })).toEqual(['maxAttempts'])
    expect(issues({ feeAmount: 'abc' })).toEqual(['feeAmount'])
    expect(issues({ feeAmount: '0' })).toEqual(['feeAmount'])
    expect(issues({ title: '  ' })).toEqual(['title'])
  })
})

describe('question drafts', () => {
  const draft = (patch) => ({ ...questionToDraft(), prompt: 'Q?', ...patch })
  const opts = (...pairs) =>
    pairs.map(([label, isCorrect], i) => ({ key: `k${i}`, label, isCorrect }))

  it('validates single answer questions', () => {
    expect(validateQuestion(draft({ options: opts(['A', true], ['B', false]) }))).toEqual({})
    expect(validateQuestion(draft({ options: opts(['A', true], ['B', true]) })).options).toMatch(
      /exactly one/,
    )
    expect(validateQuestion(draft({ options: opts(['A', true], ['', false]) })).options).toMatch(
      /two options/,
    )
    expect(validateQuestion(draft({ options: opts(['A', true], ['a ', false]) })).options).toMatch(
      /different/,
    )
  })

  it('validates the other types', () => {
    expect(
      validateQuestion(draft({ type: 'multiple', options: opts(['A', false], ['B', false]) }))
        .options,
    ).toMatch(/at least one/)
    expect(validateQuestion(draft({ type: 'true_false' })).correctAnswer).toBeTruthy()
    expect(validateQuestion(draft({ type: 'text' }))).toEqual({})
    expect(validateQuestion(draft({ prompt: ' ' })).prompt).toBeTruthy()
    expect(validateQuestion(draft({ points: '0' })).points).toBeTruthy()
  })

  it('builds the API body for each type', () => {
    expect(draftToInput(draft({ type: 'true_false', correctAnswer: 'false' }))).toEqual({
      type: 'true_false',
      prompt: 'Q?',
      explanation: null,
      points: 1,
      correctAnswer: false,
    })
    expect(draftToInput(draft({ type: 'text', points: '5' })).options).toBeUndefined()
    expect(
      draftToInput(draft({ options: opts([' A ', true], ['', false], ['B', false]) })).options,
    ).toEqual([
      { label: 'A', isCorrect: true },
      { label: 'B', isCorrect: false },
    ])
  })

  it('loads an existing true/false question', () => {
    const d = questionToDraft({
      type: 'true_false',
      prompt: 'p',
      explanation: null,
      points: 2,
      options: [
        { id: '1', label: 'True', isCorrect: false },
        { id: '2', label: 'False', isCorrect: true },
      ],
    })
    expect(d.correctAnswer).toBe('false')
    expect(d.points).toBe('2')
  })
})

describe('display helpers', () => {
  it('formats outcomes and percentages', () => {
    expect(attemptOutcome({ status: 'graded', passed: false })).toBe('failed')
    expect(attemptOutcome({ status: 'pending_review', passed: null })).toBe('pending_review')
    expect(formatPercent(44.44)).toBe('44.44%')
    expect(formatPercent(100)).toBe('100%')
    expect(formatPercent(null)).toBe('–')
  })

  it('explains eligibility', () => {
    const e = { status: 'no_attempts_left', attemptsUsed: 3, attemptsAllowed: 3 }
    expect(eligibilityText(e, String)).toBe('No attempts left (3 of 3 attempts used).')
    expect(eligibilityText({ status: 'waiting', nextAvailableAt: 'tomorrow' }, String)).toMatch(
      /tomorrow/,
    )
  })

  it('previews Markdown prompts as text', () => {
    expect(promptPreview('**Where** is the [ball](http://x)?')).toBe('Where is the ball?')
    expect(promptPreview('x'.repeat(200), 10)).toHaveLength(10)
  })
})
