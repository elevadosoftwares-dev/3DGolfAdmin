import { describe, expect, it } from 'vitest'
import { consentState, localTimeIn } from './userSettings'

describe('consentState', () => {
  it('reads the latest consent record', () => {
    expect(consentState(undefined, '1.0').state).toBe('none')
    expect(consentState({ granted: false, version: null }).state).toBe('declined')
    expect(consentState({ granted: true, version: null })).toEqual({
      state: 'accepted',
      label: 'Yes',
    })
    expect(consentState({ granted: true, version: '1.0' }, '1.0').label).toBe(
      'Accepted version 1.0',
    )
  })

  it('flags terms accepted at an older version', () => {
    expect(consentState({ granted: true, version: '1.0' }, '2.0')).toEqual({
      state: 'outdated',
      label: 'Accepted version 1.0 (current is 2.0)',
    })
  })
})

describe('localTimeIn', () => {
  const noonUtc = new Date('2026-12-07T12:00:00Z')

  it('shows the time in the zone', () => {
    expect(localTimeIn('UTC', noonUtc)).toBe('Mon 12:00')
    expect(localTimeIn('Asia/Kolkata', noonUtc)).toBe('Mon 17:30')
  })

  it('returns null for an unknown zone', () => {
    expect(localTimeIn('Not/AZone', noonUtc)).toBeNull()
  })
})
