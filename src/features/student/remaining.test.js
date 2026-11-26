import { describe, expect, it } from 'vitest'
import {
  accessSummary,
  assessmentsSummary,
  attemptsLeftText,
  daysLeft,
  eligibilityForStudent,
  lessonsSummary,
} from './remaining'

const now = new Date('2026-11-25T10:00:00Z')
const day = (iso) => iso.slice(0, 10)

describe('access', () => {
  it('counts part of a day as a day', () => {
    expect(daysLeft('2026-11-25T12:00:00Z', now)).toBe(1)
    expect(daysLeft('2027-04-18T10:00:00Z', now)).toBe(144)
    expect(daysLeft('2026-11-20T10:00:00Z', now)).toBe(0)
    expect(daysLeft(null, now)).toBeNull()
  })

  it('summarises active, ending soon, ended and unlimited access', () => {
    expect(
      accessSummary({ status: 'active', expiresAt: '2027-04-18T10:00:00Z' }, day, now),
    ).toEqual({
      value: '144 days left',
      detail: 'Until 2027-04-18',
      ended: false,
      soon: false,
    })
    expect(
      accessSummary({ status: 'active', expiresAt: '2026-11-26T09:00:00Z' }, day, now).value,
    ).toBe('1 day left')
    expect(
      accessSummary({ status: 'active', expiresAt: '2026-12-01T10:00:00Z' }, day, now).soon,
    ).toBe(true)
    expect(
      accessSummary({ status: 'expired', expiresAt: '2026-11-01T10:00:00Z' }, day, now),
    ).toMatchObject({
      value: 'Ended',
      detail: 'Access ended 2026-11-01',
      ended: true,
    })
    expect(accessSummary({ status: 'active', expiresAt: null }, day, now).value).toBe('No expiry')
  })
})

describe('lessons and assessments', () => {
  it('counts lessons left', () => {
    expect(lessonsSummary({ completedLessons: 5, totalLessons: 8, percent: 63 })).toEqual({
      value: '3 lessons left',
      detail: '5 of 8 complete',
      left: 3,
    })
    expect(lessonsSummary({ completedLessons: 2, totalLessons: 2, percent: 100 }).value).toBe(
      'All done',
    )
  })

  it('counts only required assessments not yet passed', () => {
    const a = (isRequired, status) => ({ isRequired, eligibility: { status } })
    expect(
      assessmentsSummary([a(true, 'passed'), a(true, 'waiting'), a(false, 'available')]),
    ).toEqual({
      value: '1 to pass',
      detail: '1 of 2 required passed',
      left: 1,
    })
    expect(assessmentsSummary([a(true, 'passed')]).value).toBe('All passed')
    expect(assessmentsSummary([a(false, 'available')]).value).toBe('None required')
    expect(assessmentsSummary([]).value).toBe('None')
  })

  it('describes attempts left and eligibility', () => {
    expect(attemptsLeftText({ attemptsUsed: 1, attemptsAllowed: 3 })).toBe('2 of 3 attempts left')
    expect(attemptsLeftText({ attemptsUsed: 4, attemptsAllowed: 3 })).toBe('0 of 3 attempts left')
    expect(attemptsLeftText({ attemptsUsed: 0, attemptsAllowed: null })).toBe('No attempt limit')
    expect(
      eligibilityForStudent({ status: 'waiting', nextAvailableAt: '2026-11-26T10:00:00Z' }, day),
    ).toBe('You can retake it from 2026-11-26')
    expect(eligibilityForStudent({ status: 'locked' }, day)).toBe(
      'Opens when you finish the lessons',
    )
  })
})
