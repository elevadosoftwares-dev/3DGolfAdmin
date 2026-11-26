/**
 * Access levels: the permissions of a role shown as one level per area
 * (No access / View only / Can edit / Full access) plus a few separate switches.
 * The areas come from `GET /api/admin/roles/areas`; levels are cumulative.
 * @module lib/access
 */

/**
 * @typedef {object} AccessLevel
 * @property {string} key
 * @property {string} label
 * @property {string[]} permissions added by this level (on top of the ones before it)
 * @property {string} summary
 *
 * @typedef {object} AccessExtra
 * @property {string} key permission key
 * @property {string} label
 * @property {string} summary
 *
 * @typedef {object} AccessArea
 * @property {string} key
 * @property {string} label
 * @property {string} description
 * @property {AccessLevel[]} levels
 * @property {AccessExtra[]} extras
 * @property {boolean} [available] false while the area's screens don't exist yet
 * @property {boolean} [sensitive] lets people change who can do what
 */

export const NO_ACCESS = 'none'
export const CUSTOM = 'custom'

/** Every permission an area controls (levels and extras). */
export function areaPermissions(area) {
  return [...area.levels.flatMap((l) => l.permissions), ...area.extras.map((e) => e.key)]
}

/** The permissions a level gives, including the levels below it. */
export function permissionsUpTo(area, levelKey) {
  const keys = []
  for (const level of area.levels) {
    keys.push(...level.permissions)
    if (level.key === levelKey) return keys
  }
  return levelKey === NO_ACCESS ? [] : keys
}

/**
 * The level a set of permissions matches: the highest level whose permissions (and all
 * below) are present. `custom` when a higher level is only partly there.
 * @param {AccessArea} area
 * @param {Iterable<string>} permissions
 * @returns {string} a level key, `none` or `custom`
 */
export function levelOf(area, permissions) {
  const set = new Set(permissions)
  let current = NO_ACCESS
  let index = 0
  for (; index < area.levels.length; index++) {
    const level = area.levels[index]
    if (level.permissions.every((k) => set.has(k))) current = level.key
    else break
  }
  const rest = area.levels.slice(index).flatMap((l) => l.permissions)
  return rest.some((k) => set.has(k)) ? CUSTOM : current
}

/** Adds permissions that others depend on (edit needs view), like the API does. */
export function withImplied(keys, implies = {}) {
  const set = new Set(keys)
  let grew = true
  while (grew) {
    grew = false
    for (const key of [...set]) {
      for (const needed of implies[key] ?? []) {
        if (!set.has(needed)) {
          set.add(needed)
          grew = true
        }
      }
    }
  }
  return [...set]
}

/**
 * Sets an area to a level. `none` also switches the area's extras off, since they
 * depend on being able to see the area.
 * @param {string[]} permissions
 * @param {AccessArea} area
 * @param {string} levelKey
 * @returns {string[]}
 */
export function setLevel(permissions, area, levelKey) {
  const levelKeys = new Set(area.levels.flatMap((l) => l.permissions))
  const extraKeys = new Set(area.extras.map((e) => e.key))
  const kept = permissions.filter(
    (k) => !levelKeys.has(k) && !(levelKey === NO_ACCESS && extraKeys.has(k)),
  )
  return [...kept, ...permissionsUpTo(area, levelKey)]
}

/**
 * Switches an extra on or off. Switching one on also gives the area's first level when it
 * had no access (you can't act on what you can't see).
 */
export function setExtra(permissions, area, extraKey, on, implies = {}) {
  const without = permissions.filter((k) => k !== extraKey)
  if (!on) return without
  return withImplied([...without, extraKey], implies)
}

/** Whether a role has anything at all in an area. */
export function hasAnyAccess(area, permissions) {
  const set = new Set(permissions)
  return areaPermissions(area).some((k) => set.has(k))
}

/** Label of a level key for an area. */
export function levelLabel(area, levelKey) {
  if (levelKey === NO_ACCESS) return 'No access'
  if (levelKey === CUSTOM) return 'Custom'
  return area.levels.find((l) => l.key === levelKey)?.label ?? levelKey
}

/** How much a level gives, 0 (none) … 1 (everything); `custom` counts as partial. */
export function levelStrength(area, levelKey) {
  if (levelKey === NO_ACCESS) return 0
  if (levelKey === CUSTOM) return 0.5
  const i = area.levels.findIndex((l) => l.key === levelKey)
  return (i + 1) / area.levels.length
}

/**
 * What changed between two permission lists, by area, in words.
 * @returns {{ area: AccessArea, from: string, to: string }[]}
 */
export function describeChanges(areas, before, after) {
  const changes = []
  for (const area of areas) {
    const from = levelOf(area, before)
    const to = levelOf(area, after)
    const extrasChanged = area.extras.some((e) => before.includes(e.key) !== after.includes(e.key))
    if (from !== to || extrasChanged) changes.push({ area, from, to })
  }
  return changes
}

/** Counts areas a role can reach, for the role list. */
export function accessCount(areas, permissions) {
  return areas.filter((a) => hasAnyAccess(a, permissions)).length
}
