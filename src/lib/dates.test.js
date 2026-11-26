import { describe, expect, it } from 'vitest'
import { formatDate, getTimeZoneOffsetMinutes, zonedStartOfDayISO } from './dates'

describe('formatDate', () => {
  it('formats in the given time zone', () => {
    const iso = '2026-11-24T23:30:00.000Z'
    const opts = { year: 'numeric', month: '2-digit', day: '2-digit' }
    // 23:30 UTC is already the next day in Kolkata (+05:30).
    expect(formatDate(iso, 'UTC', opts)).toMatch(/24/)
    expect(formatDate(iso, 'Asia/Kolkata', opts)).toMatch(/25/)
  })
  it('returns an empty string for missing or invalid input', () => {
    expect(formatDate(null, 'UTC')).toBe('')
    expect(formatDate('not a date', 'UTC')).toBe('')
  })
  it('falls back to UTC for an unknown zone', () => {
    expect(formatDate('2026-01-01T00:00:00Z', 'Mars/Base')).not.toBe('')
  })
})

describe('zonedStartOfDayISO', () => {
  it('returns midnight with the zone offset', () => {
    expect(zonedStartOfDayISO('2026-11-01', 'Asia/Kolkata')).toBe('2026-11-01T00:00:00+05:30')
    expect(zonedStartOfDayISO('2026-11-01', 'UTC')).toBe('2026-11-01T00:00:00+00:00')
    expect(zonedStartOfDayISO('2026-01-15', 'America/New_York')).toBe('2026-01-15T00:00:00-05:00')
  })
  it('handles daylight saving time', () => {
    expect(zonedStartOfDayISO('2026-07-15', 'Europe/London')).toBe('2026-07-15T00:00:00+01:00')
  })
  it('adds days (exclusive "to" bound), across month ends', () => {
    expect(zonedStartOfDayISO('2026-11-30', 'UTC', 1)).toBe('2026-12-01T00:00:00+00:00')
  })
  it('rejects invalid input', () => {
    expect(zonedStartOfDayISO('', 'UTC')).toBeUndefined()
    expect(zonedStartOfDayISO('2026/11/01', 'UTC')).toBeUndefined()
  })
})

describe('getTimeZoneOffsetMinutes', () => {
  it('computes offsets', () => {
    const t = Date.UTC(2026, 0, 1)
    expect(getTimeZoneOffsetMinutes(t, 'UTC')).toBe(0)
    expect(getTimeZoneOffsetMinutes(t, 'Asia/Kolkata')).toBe(330)
  })
})
