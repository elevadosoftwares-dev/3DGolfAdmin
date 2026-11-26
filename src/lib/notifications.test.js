import { describe, expect, it } from 'vitest'
import {
  describeDays,
  formatDays,
  insertPlaceholder,
  parseDays,
  placeholdersIn,
  triesText,
} from './notifications'

describe('parseDays', () => {
  it('reads comma or space separated days, largest first, without duplicates', () => {
    expect(parseDays('3, 14')).toEqual({ days: [14, 3] })
    expect(parseDays('30 7 7')).toEqual({ days: [30, 7] })
    expect(parseDays(' 1;2 ')).toEqual({ days: [2, 1] })
  })
  it('allows switching the reminder off', () => {
    expect(parseDays('')).toEqual({ days: [] })
    expect(parseDays('  ')).toEqual({ days: [] })
  })
  it('rejects anything but 1-365 whole days, at most 5', () => {
    expect(parseDays('0')).toHaveProperty('error')
    expect(parseDays('366')).toHaveProperty('error')
    expect(parseDays('2.5')).toHaveProperty('error')
    expect(parseDays('two')).toHaveProperty('error')
    expect(parseDays('1,2,3,4,5,6')).toEqual({ error: 'At most 5 reminders' })
  })
})

describe('describeDays', () => {
  it('reads naturally', () => {
    expect(describeDays([])).toBe('Off')
    expect(describeDays([1])).toBe('1 day before')
    expect(describeDays([3])).toBe('3 days before')
    expect(describeDays([3, 14])).toBe('14 and 3 days before')
    expect(describeDays([60, 30, 7])).toBe('60, 30 and 7 days before')
  })
  it('formats for an input', () => {
    expect(formatDays([14, 3])).toBe('14, 3')
  })
})

describe('insertPlaceholder', () => {
  it('inserts at the caret or replaces the selection', () => {
    expect(insertPlaceholder('Hi !', 'firstName', 3)).toEqual({
      text: 'Hi {{firstName}}!',
      caret: 16,
    })
    expect(insertPlaceholder('Hi NAME', 'firstName', 3, 7)).toEqual({
      text: 'Hi {{firstName}}',
      caret: 16,
    })
  })
  it('finds placeholders like the API', () => {
    expect(placeholdersIn('{{a}} {{ b1 }} {{1x}} {c}')).toEqual(['a', 'b1'])
  })
})

describe('triesText', () => {
  it('describes tries', () => {
    expect(triesText({ status: 'skipped', attempts: 0, maxAttempts: 5 })).toBe('–')
    expect(triesText({ status: 'queued', attempts: 0, maxAttempts: 5 })).toBe('Not tried yet')
    expect(triesText({ status: 'failed', attempts: 5, maxAttempts: 5 })).toBe('5 of 5')
  })
})
