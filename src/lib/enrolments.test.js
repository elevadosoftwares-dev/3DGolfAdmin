import { describe, expect, it } from 'vitest'
import {
  addDaysToDate,
  dateInZone,
  daysLeft,
  defaultExpiry,
  endOfDayISO,
  personName,
  todayInZone,
} from './enrolments'
import { filenameFromDisposition } from './download'

describe('enrolment dates', () => {
  it('ends access at the last second of the chosen local day', () => {
    expect(endOfDayISO('2027-01-31', 'UTC')).toBe('2027-01-31T23:59:59.000Z')
    expect(endOfDayISO('2027-01-31', 'Asia/Kolkata')).toBe('2027-01-31T18:29:59.000Z')
    expect(endOfDayISO('2027-07-01', 'Europe/London')).toBe('2027-07-01T22:59:59.000Z')
    expect(endOfDayISO('nope', 'UTC')).toBeUndefined()
  })

  it('finds today in a time zone', () => {
    const now = new Date('2026-11-25T20:00:00Z')
    expect(todayInZone('UTC', now)).toBe('2026-11-25')
    expect(todayInZone('Asia/Kolkata', now)).toBe('2026-11-26')
    expect(todayInZone('America/Los_Angeles', now)).toBe('2026-11-25')
  })

  it('round-trips a stored expiry to the date input', () => {
    expect(dateInZone(endOfDayISO('2027-03-10', 'Asia/Kolkata'), 'Asia/Kolkata')).toBe('2027-03-10')
    expect(dateInZone(null, 'UTC')).toBe('')
  })

  it('adds days across month ends', () => {
    expect(addDaysToDate('2026-12-30', 3)).toBe('2027-01-02')
  })

  it('computes the default expiry and days left', () => {
    const now = new Date('2026-01-01T00:00:00Z')
    expect(defaultExpiry(30, now)).toBe('2026-01-31T00:00:00.000Z')
    expect(defaultExpiry(null, now)).toBeNull()
    expect(daysLeft('2026-01-11T12:00:00Z', now)).toBe(10)
    expect(daysLeft('2025-12-31T00:00:00Z', now)).toBe(-1)
    expect(daysLeft(null, now)).toBeNull()
  })
})

describe('helpers', () => {
  it('names people', () => {
    expect(personName({ firstName: 'Sam', lastName: 'Swing' })).toBe('Sam Swing')
    expect(personName({ email: 'a@b.c' })).toBe('a@b.c')
  })

  it('reads the file name from Content-Disposition', () => {
    expect(
      filenameFromDisposition('attachment; filename="enrolments-2026-11-25.csv"', 'x.csv'),
    ).toBe('enrolments-2026-11-25.csv')
    expect(filenameFromDisposition(null, 'x.csv')).toBe('x.csv')
  })
})
