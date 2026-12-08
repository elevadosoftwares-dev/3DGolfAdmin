import { describe, expect, it } from 'vitest'
import { formatPeriod, formatRate, mainCurrency, quickRanges } from './reports'

describe('quickRanges', () => {
  it('ends every range today', () => {
    const ranges = quickRanges('2026-12-08')
    expect(ranges.every((r) => r.to === '2026-12-08')).toBe(true)
    expect(ranges.find((r) => r.label === 'Last 7 days').from).toBe('2026-12-02')
    expect(ranges.find((r) => r.label === 'This year').from).toBe('2026-01-01')
  })
})

describe('formatPeriod', () => {
  it('formats each grouping', () => {
    expect(formatPeriod('2026-12-08', 'day')).toBe('8 Dec')
    expect(formatPeriod('2026-12-07', 'week')).toBe('w/c 7 Dec')
    expect(formatPeriod('2026-12-01', 'month')).toBe('Dec 2026')
  })
})

describe('formatRate', () => {
  it('shows a dash when there is no rate', () => {
    expect(formatRate(null)).toBe('–')
    expect(formatRate(53.3)).toBe('53.3%')
  })
})

describe('mainCurrency', () => {
  it('picks the currency with the most money', () => {
    expect(
      mainCurrency([
        { currency: 'GBP', totalMinor: 100 },
        { currency: 'USD', totalMinor: 500 },
      ]),
    ).toBe('USD')
    expect(mainCurrency([])).toBe(null)
  })
})
