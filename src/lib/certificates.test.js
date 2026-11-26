import { describe, expect, it } from 'vitest'
import {
  CERTIFICATE_NUMBER,
  isCurrent,
  normaliseCertificateNumber,
  parseMonths,
  validityText,
} from './certificates'

describe('parseMonths', () => {
  it('reads empty as never', () => {
    expect(parseMonths('')).toBeNull()
    expect(parseMonths('  ')).toBeNull()
  })
  it('accepts whole months from 1 to 600', () => {
    expect(parseMonths('1')).toBe(1)
    expect(parseMonths(' 24 ')).toBe(24)
    expect(parseMonths('600')).toBe(600)
  })
  it('rejects anything else', () => {
    for (const bad of ['0', '601', '1.5', '-3', 'abc', '12m'])
      expect(parseMonths(bad)).toBeUndefined()
  })
})

describe('validityText', () => {
  it('words the period', () => {
    expect(validityText(null)).toBe('Never expires')
    expect(validityText(12)).toBe('1 year')
    expect(validityText(36)).toBe('3 years')
    expect(validityText(1)).toBe('1 month')
    expect(validityText(18)).toBe('18 months')
  })
})

describe('normaliseCertificateNumber', () => {
  it('upper-cases and strips spaces', () => {
    expect(normaliseCertificateNumber(' 3dg-7k2m-qx9p ')).toBe('3DG-7K2M-QX9P')
  })
  it('adds the dashes back', () => {
    expect(normaliseCertificateNumber('3dg7k2mqx9p')).toBe('3DG-7K2M-QX9P')
    expect(normaliseCertificateNumber('3DG 7K2M QX9P')).toBe('3DG-7K2M-QX9P')
  })
  it('turns typographic dashes into hyphens', () => {
    expect(normaliseCertificateNumber('3DG–7K2M—QX9P')).toBe('3DG-7K2M-QX9P')
  })
  it('leaves other input for the API to reject', () => {
    expect(normaliseCertificateNumber('hello')).toBe('HELLO')
  })
})

describe('CERTIFICATE_NUMBER', () => {
  it('matches issued numbers only', () => {
    expect(CERTIFICATE_NUMBER.test('3DG-7K2M-QX9P')).toBe(true)
    // 0, 1, I, L and O are never used.
    expect(CERTIFICATE_NUMBER.test('3DG-7K2M-QX0P')).toBe(false)
    expect(CERTIFICATE_NUMBER.test('3DG-7K2M-QXIP')).toBe(false)
    expect(CERTIFICATE_NUMBER.test('3DG-7K2M-QX9')).toBe(false)
  })
})

describe('isCurrent', () => {
  it('is true for valid and expired', () => {
    expect(isCurrent('active')).toBe(true)
    expect(isCurrent('expired')).toBe(true)
    expect(isCurrent('revoked')).toBe(false)
    expect(isCurrent('superseded')).toBe(false)
  })
})
