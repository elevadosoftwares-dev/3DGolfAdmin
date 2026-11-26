import { describe, expect, it } from 'vitest'
import {
  formatBytes,
  inputToMinor,
  minorToInput,
  moveItem,
  pickTitle,
  slugify,
  SLUG_PATTERN,
} from './content'

describe('money', () => {
  it('converts minor units to input text', () => {
    expect(minorToInput(49900, 'GBP')).toBe('499.00')
    expect(minorToInput(5, 'USD')).toBe('0.05')
    expect(minorToInput(1500, 'JPY')).toBe('1500')
  })

  it('parses input text without floating point errors', () => {
    expect(inputToMinor('499', 'GBP')).toBe(49900)
    expect(inputToMinor('499.9', 'GBP')).toBe(49990)
    expect(inputToMinor('0.29', 'EUR')).toBe(29)
    expect(inputToMinor('1,299.99', 'USD')).toBe(129999)
    expect(inputToMinor('1500', 'JPY')).toBe(1500)
  })

  it('rejects invalid amounts', () => {
    expect(inputToMinor('', 'GBP')).toBeNull()
    expect(inputToMinor('-1', 'GBP')).toBeNull()
    expect(inputToMinor('1.999', 'GBP')).toBeNull()
    expect(inputToMinor('abc', 'GBP')).toBeNull()
    expect(inputToMinor('10.5', 'JPY')).toBeNull()
  })
})

describe('slugify', () => {
  it('makes API-valid slugs', () => {
    expect(slugify('Level 1 Coaching Certificate')).toBe('level-1-coaching-certificate')
    expect(slugify('  Él  Agarre — básico!  ')).toBe('el-agarre-basico')
    expect(SLUG_PATTERN.test(slugify('A -- B'))).toBe(true)
  })

  it('caps the length at 120 without a trailing hyphen', () => {
    const slug = slugify(`${'a'.repeat(119)} b`)
    expect(slug.length).toBeLessThanOrEqual(120)
    expect(slug.endsWith('-')).toBe(false)
  })
})

describe('formatBytes', () => {
  it('uses readable units', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(4108)).toBe('4.0 KB')
    expect(formatBytes(2 * 1024 ** 3)).toBe('2.0 GB')
    expect(formatBytes(null)).toBe('—')
  })
})

describe('pickTitle', () => {
  const translations = { en: { title: 'The grip' }, es: { title: 'El agarre' } }
  it('prefers the requested language, then the fallback', () => {
    expect(pickTitle(translations, 'es', 'en')).toEqual({ title: 'El agarre', language: 'es' })
    expect(pickTitle(translations, 'fr', 'en')).toEqual({ title: 'The grip', language: 'en' })
    expect(pickTitle({ es: { title: 'X' } }, 'fr', 'en')).toEqual({ title: 'X', language: 'es' })
    expect(pickTitle({}, 'fr', 'en')).toBeNull()
  })
})

describe('moveItem', () => {
  it('swaps neighbours and refuses to move past the ends', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b'], 0, -1)).toBeNull()
    expect(moveItem(['a', 'b'], 1, 1)).toBeNull()
  })
})
