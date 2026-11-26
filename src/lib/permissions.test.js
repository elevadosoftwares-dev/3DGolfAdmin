import { describe, expect, it } from 'vitest'
import {
  assignableRoles,
  canManageUser,
  groupPermissions,
  hasPermission,
  isAdmin,
  isRoleWithinMine,
  roleLabel,
} from './permissions'

const admin = { role: 'admin', permissions: ['users.read', 'users.manage', 'roles.manage'] }
const manager = { role: 'instructor', permissions: ['users.read', 'users.manage'] }
const reader = { role: 'instructor', permissions: ['users.read'] }

describe('hasPermission', () => {
  it('checks the permission list', () => {
    expect(hasPermission(reader, 'users.read')).toBe(true)
    expect(hasPermission(reader, 'users.manage')).toBe(false)
  })
  it('treats an empty key as "any logged-in user"', () => {
    expect(hasPermission(reader, null)).toBe(true)
    expect(hasPermission(undefined, null)).toBe(false)
  })
  it('is false when logged out', () => {
    expect(hasPermission(undefined, 'users.read')).toBe(false)
    expect(hasPermission({ permissions: undefined }, 'users.read')).toBe(false)
  })
})

describe('canManageUser', () => {
  it('requires users.manage', () => {
    expect(canManageUser(reader, { role: 'student' })).toBe(false)
    expect(canManageUser(manager, { role: 'student' })).toBe(true)
  })
  it('lets only admins manage admin accounts', () => {
    expect(canManageUser(manager, { role: 'admin' })).toBe(false)
    expect(canManageUser(admin, { role: 'admin' })).toBe(true)
  })
  it('is false without a target', () => {
    expect(canManageUser(admin, undefined)).toBe(false)
  })
})

const ROLES = [
  { name: 'admin', fullAccess: true, permissions: ['users.read', 'users.manage', 'payments.read'] },
  { name: 'instructor', fullAccess: false, permissions: ['users.read'] },
  { name: 'finance', fullAccess: false, permissions: ['payments.read'] },
  { name: 'student', fullAccess: false, permissions: [] },
]

describe('assignableRoles / isAdmin', () => {
  it('offers every role to admins', () => {
    expect(assignableRoles(admin, ROLES).map((r) => r.name)).toEqual([
      'admin',
      'instructor',
      'finance',
      'student',
    ])
    expect(isAdmin(admin)).toBe(true)
    expect(isAdmin(manager)).toBe(false)
  })
  it('offers others only roles no stronger than their own', () => {
    expect(assignableRoles(manager, ROLES).map((r) => r.name)).toEqual(['instructor', 'student'])
    expect(isRoleWithinMine(manager, ROLES[2])).toBe(false)
  })
  it('stops managing stronger accounts when roles are known', () => {
    expect(canManageUser(manager, { role: 'finance' }, ROLES)).toBe(false)
    expect(canManageUser(manager, { role: 'student' }, ROLES)).toBe(true)
    expect(canManageUser(manager, { role: 'finance' })).toBe(true)
  })
  it('labels roles', () => {
    expect(roleLabel('finance_team')).toBe('Finance team')
    expect(roleLabel('coach', 'Head coach')).toBe('Head coach')
  })
})

describe('groupPermissions', () => {
  it('groups by key prefix, sorted by group name', () => {
    const groups = groupPermissions([
      { key: 'users.read' },
      { key: 'courses.read' },
      { key: 'users.manage' },
      { key: 'audit.read' },
    ])
    expect(groups.map((g) => g.group)).toEqual(['audit', 'courses', 'users'])
    expect(groups[2].items.map((p) => p.key)).toEqual(['users.read', 'users.manage'])
  })
})
