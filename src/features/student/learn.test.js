import { describe, expect, it } from 'vitest'
import {
  assessmentAction,
  formatClock,
  isAnswered,
  placeAssessments,
  scoreText,
  shouldSavePosition,
  timeLeftText,
} from './learn'

describe('student player helpers', () => {
  it('formats the timer', () => {
    expect(formatClock(845)).toBe('14:05')
    expect(formatClock(5)).toBe('0:05')
    expect(formatClock(3723)).toBe('1:02:03')
    expect(formatClock(-3)).toBe('0:00')
    expect(timeLeftText(845)).toBe('15 minutes left')
    expect(timeLeftText(45)).toBe('45 seconds left')
    expect(timeLeftText(60)).toBe('1 minute left')
    expect(timeLeftText(0)).toBe('Time is up')
  })

  it('picks the assessment button', () => {
    expect(assessmentAction({ status: 'available', canStart: true })).toEqual({ label: 'Start' })
    expect(assessmentAction({ status: 'retake_available', canStart: true }).label).toBe('Retake')
    expect(assessmentAction({ status: 'in_progress', canStart: false }).label).toBe(
      'Continue attempt',
    )
    expect(assessmentAction({ status: 'waiting', canStart: false })).toBeNull()
    expect(assessmentAction(null)).toBeNull()
  })

  it('places assessments after their module', () => {
    const { byModule, end } = placeAssessments(
      [{ id: 'm1' }, { id: 'm2' }],
      [
        { id: 'a', moduleId: 'm1' },
        { id: 'b', moduleId: null },
        { id: 'c', moduleId: 'gone' },
        { id: 'd', moduleId: 'm1' },
      ],
    )
    expect(byModule.get('m1').map((a) => a.id)).toEqual(['a', 'd'])
    expect(byModule.has('m2')).toBe(false)
    expect(end.map((a) => a.id)).toEqual(['b', 'c'])
  })

  it('knows when a question is answered', () => {
    expect(isAnswered(null)).toBe(false)
    expect(isAnswered({ optionIds: [] })).toBe(false)
    expect(isAnswered({ optionIds: ['x'] })).toBe(true)
    expect(isAnswered({ text: '  ' })).toBe(false)
    expect(isAnswered({ text: 'routine' })).toBe(true)
  })

  it('saves the video position every 15 s and at the end', () => {
    expect(shouldSavePosition(0.5, null, 600)).toBe(false)
    expect(shouldSavePosition(3, null, 600)).toBe(true)
    expect(shouldSavePosition(10, 3, 600)).toBe(false)
    expect(shouldSavePosition(18, 3, 600)).toBe(true)
    expect(shouldSavePosition(599.6, 590, 600)).toBe(true)
    expect(shouldSavePosition(10, null, NaN)).toBe(false)
  })

  it('writes the score line', () => {
    expect(scoreText({ scorePercent: 63.64, scorePoints: 7, maxPoints: 11 })).toBe(
      '63.6% · 7 of 11 points',
    )
    expect(scoreText({ scorePercent: 100, scorePoints: 1, maxPoints: 1 })).toBe(
      '100% · 1 of 1 point',
    )
  })
})
