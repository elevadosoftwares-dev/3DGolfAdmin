import { describe, expect, it } from 'vitest'
import { attentionItems, change, compactNumber, greeting, niceScale } from './dashboard'

describe('change', () => {
  it('compares with the previous period', () => {
    expect(change(12, 10)).toEqual({ direction: 'up', text: '+20%' })
    expect(change(5, 10)).toEqual({ direction: 'down', text: '-50%' })
    expect(change(3, 3)).toEqual({ direction: 'flat', text: 'No change' })
    expect(change(3, 0)).toEqual({ direction: 'new', text: 'New this period' })
    expect(change(1001, 1000)).toEqual({ direction: 'up', text: '<1%' })
    expect(change(null, 3)).toBeNull()
  })
  it('compares rates in points', () => {
    expect(change(80, 75, { points: true })).toEqual({ direction: 'up', text: '+5 pts' })
    expect(change(70, 75, { points: true })).toEqual({ direction: 'down', text: '-5 pts' })
  })
})

describe('niceScale', () => {
  it('rounds the axis up and spaces ticks evenly', () => {
    expect(niceScale([0, 0])).toEqual({ max: 4, ticks: [0, 2, 4] })
    expect(niceScale([1, 3])).toEqual({ max: 3, ticks: [0, 1, 2, 3] })
    expect(niceScale([7, 2])).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] })
    expect(niceScale([4500])).toEqual({ max: 6000, ticks: [0, 2000, 4000, 6000] })
  })
})

describe('labels', () => {
  it('greets by time of day and shortens numbers', () => {
    expect(greeting(8)).toBe('Good morning')
    expect(greeting(13)).toBe('Good afternoon')
    expect(greeting(21)).toBe('Good evening')
    expect(compactNumber(950)).toBe('950')
    expect(compactNumber(1234)).toBe('1.2k')
  })
})

describe('attentionItems', () => {
  it('lists only what needs doing and the viewer may see', () => {
    const items = attentionItems({
      assessments: { pendingReview: 2 },
      emails: { failed: 0 },
      certificates: { renewalRequests: 1 },
      enrolments: null,
      courses: { draft: 0 },
    })
    expect(items.map((i) => [i.key, i.label])).toEqual([
      ['grading', 'answers to mark'],
      ['renewals', 'certificate renewal request'],
    ])
  })
  it('puts help requests first, the late ones separately', () => {
    const items = attentionItems({ support: { open: 3, waitingOver24h: 1 } })
    expect(items.map((i) => [i.key, i.count])).toEqual([
      ['support-late', 1],
      ['support', 2],
    ])
  })
})
