import { describe, expect, it } from 'vitest'
import { categoryLabel, formatWaiting, responseTimeText, waitingTime } from './support'

describe('categoryLabel', () => {
  it('names the kind of data request', () => {
    expect(categoryLabel({ category: 'data_request', dataRequest: 'deletion' })).toBe(
      'Data request: Delete my account',
    )
  })
  it('uses the category label otherwise', () => {
    expect(categoryLabel({ category: 'payment', dataRequest: null })).toBe('Payments & orders')
  })
})

describe('waitingTime', () => {
  const now = new Date('2026-12-08T12:00:00Z')
  it('only counts requests waiting for staff', () => {
    expect(
      waitingTime({ status: 'answered', lastMessageAt: '2026-12-01T00:00:00Z' }, 24, now),
    ).toBe(null)
  })
  it('flags requests waiting longer than the limit', () => {
    const w = waitingTime({ status: 'open', lastMessageAt: '2026-12-07T06:00:00Z' }, 24, now)
    expect(w).toEqual({ hours: 30, overdue: true })
    expect(
      waitingTime({ status: 'open', lastMessageAt: '2026-12-08T06:00:00Z' }, 24, now)?.overdue,
    ).toBe(false)
  })
})

describe('formatWaiting', () => {
  it('uses hours, then days', () => {
    expect(formatWaiting(0.5)).toBe('under 1 h')
    expect(formatWaiting(30)).toBe('30 h')
    expect(formatWaiting(72)).toBe('3 d')
  })
})

describe('responseTimeText', () => {
  it('prefers whole days', () => {
    expect(responseTimeText(48)).toBe('2 days')
    expect(responseTimeText(24)).toBe('1 day')
    expect(responseTimeText(6)).toBe('6 hours')
    expect(responseTimeText(1)).toBe('1 hour')
  })
})
