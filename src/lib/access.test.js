import { describe, expect, it } from 'vitest'
import {
  accessCount,
  describeChanges,
  levelOf,
  levelStrength,
  permissionsUpTo,
  setExtra,
  setLevel,
  withImplied,
} from './access'

const courses = {
  key: 'courses',
  label: 'Courses',
  levels: [
    { key: 'view', label: 'View only', permissions: ['courses.read'] },
    { key: 'edit', label: 'Can edit', permissions: ['courses.manage'] },
    { key: 'full', label: 'Full access', permissions: ['courses.publish'] },
  ],
  extras: [{ key: 'announcements.manage', label: 'Announcements' }],
}
const audit = {
  key: 'audit',
  label: 'Audit',
  levels: [{ key: 'view', label: 'View only', permissions: ['audit.read'] }],
  extras: [],
}
const implies = { 'announcements.manage': ['courses.read'], 'courses.manage': ['courses.read'] }

describe('levelOf', () => {
  it('finds the highest complete level', () => {
    expect(levelOf(courses, [])).toBe('none')
    expect(levelOf(courses, ['courses.read'])).toBe('view')
    expect(levelOf(courses, ['courses.read', 'courses.manage'])).toBe('edit')
    expect(levelOf(courses, ['courses.read', 'courses.manage', 'courses.publish'])).toBe('full')
  })
  it('ignores extras and other areas', () => {
    expect(levelOf(courses, ['announcements.manage', 'audit.read'])).toBe('none')
  })
  it('reports custom when a higher level is there without a lower one', () => {
    expect(levelOf(courses, ['courses.read', 'courses.publish'])).toBe('custom')
    expect(levelOf(courses, ['courses.manage'])).toBe('custom')
  })
})

describe('setLevel / setExtra', () => {
  it('replaces the area levels and keeps everything else', () => {
    const p = setLevel(['audit.read', 'courses.read', 'courses.publish'], courses, 'edit')
    expect(p.sort()).toEqual(['audit.read', 'courses.manage', 'courses.read'])
    expect(permissionsUpTo(courses, 'full')).toEqual([
      'courses.read',
      'courses.manage',
      'courses.publish',
    ])
  })
  it('no access also clears the extras', () => {
    expect(setLevel(['courses.read', 'announcements.manage'], courses, 'none')).toEqual([])
  })
  it('switching an extra on gives view access', () => {
    expect(setExtra([], courses, 'announcements.manage', true, implies).sort()).toEqual([
      'announcements.manage',
      'courses.read',
    ])
    expect(
      setExtra(['announcements.manage', 'courses.read'], courses, 'announcements.manage', false),
    ).toEqual(['courses.read'])
  })
  it('withImplied follows chains once', () => {
    expect(withImplied(['courses.manage', 'courses.manage'], implies).sort()).toEqual([
      'courses.manage',
      'courses.read',
    ])
  })
})

describe('summaries', () => {
  it('describes changes per area', () => {
    const changes = describeChanges(
      [courses, audit],
      ['courses.read'],
      ['courses.read', 'courses.manage', 'audit.read'],
    )
    expect(changes.map((c) => [c.area.key, c.from, c.to])).toEqual([
      ['courses', 'view', 'edit'],
      ['audit', 'none', 'view'],
    ])
    expect(
      describeChanges([courses], ['courses.read'], ['courses.read', 'announcements.manage']),
    ).toHaveLength(1)
  })
  it('counts areas and strength', () => {
    expect(accessCount([courses, audit], ['announcements.manage'])).toBe(1)
    expect(levelStrength(courses, 'edit')).toBeCloseTo(2 / 3)
    expect(levelStrength(audit, 'none')).toBe(0)
  })
})
