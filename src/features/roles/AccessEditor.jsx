import { useState } from 'react'
import { ChevronDown, ShieldAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  CUSTOM,
  levelOf,
  NO_ACCESS,
  permissionsUpTo,
  setExtra,
  setLevel,
  withImplied,
} from '@/lib/access'
import { cn } from '@/lib/utils'
import { StrengthMeter } from './StrengthMeter'

/**
 * One area: a row of level choices (No access, View only, …) and its extra switches.
 * @param {object} props
 * @param {import('@/lib/access').AccessArea} props.area
 * @param {string[]} props.permissions the role's current (draft) permissions
 * @param {(next: string[]) => void} props.onChange
 * @param {Record<string, string[]>} props.implies
 * @param {boolean} props.readOnly
 * @param {(keys: string[]) => boolean} props.canGive whether the viewer may give these permissions
 */
function AreaRow({ area, permissions, onChange, implies, readOnly, canGive }) {
  const level = levelOf(area, permissions)
  const options = [
    { key: NO_ACCESS, label: 'No access', summary: 'Hidden from the menu.' },
    ...area.levels,
  ]
  const current = options.find((o) => o.key === level)
  const name = `area-${area.key}`
  const index = options.findIndex((o) => o.key === level)

  return (
    <li
      className={cn(
        'grid gap-3 rounded-lg border bg-card p-4 lg:grid-cols-[minmax(0,15rem)_1fr] lg:gap-6',
        area.available === false && 'border-dashed',
      )}
    >
      <div className="grid content-start gap-1">
        <h3 className="flex flex-wrap items-center gap-2 font-medium" id={`${name}-title`}>
          {area.label}
          {area.sensitive && (
            <ShieldAlert className="size-4 text-warning" aria-label="Sensitive: controls access" />
          )}
          {area.available === false && (
            <Badge variant="outline" className="font-normal text-muted-foreground">
              Coming later
            </Badge>
          )}
        </h3>
        <p className="text-sm text-muted-foreground">{area.description}</p>
        <StrengthMeter
          value={level === CUSTOM ? 0.5 : index / (options.length - 1)}
          label={level === CUSTOM ? 'Custom' : current?.label}
        />
      </div>

      <div className="grid min-w-0 content-start gap-3">
        <fieldset aria-labelledby={`${name}-title`} disabled={readOnly} className="min-w-0">
          <div className="flex flex-wrap gap-1.5 rounded-lg bg-muted p-1" role="presentation">
            {options.map((option) => {
              const id = `${name}-${option.key}`
              const checked = level === option.key
              const adds = permissionsUpTo(area, option.key).filter((k) => !permissions.includes(k))
              const blocked = !checked && adds.length > 0 && !canGive(adds)
              return (
                <label
                  key={option.key}
                  htmlFor={id}
                  title={blocked ? 'Your own role can’t do this, so you can’t give it' : undefined}
                  className={cn(
                    'relative flex min-h-9 flex-1 basis-24 cursor-pointer items-center justify-center rounded-md px-3 py-1.5 text-center text-sm font-medium text-muted-foreground transition-colors select-none',
                    'hover:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                    checked && 'bg-background text-foreground shadow-sm',
                    checked && option.key !== NO_ACCESS && 'text-primary',
                    (readOnly || blocked) &&
                      'cursor-not-allowed opacity-60 hover:text-muted-foreground',
                  )}
                >
                  <input
                    type="radio"
                    id={id}
                    name={name}
                    value={option.key}
                    checked={checked}
                    disabled={readOnly || blocked}
                    onChange={() => onChange(setLevel(permissions, area, option.key))}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              )
            })}
          </div>
        </fieldset>
        <p className="text-sm" aria-live="polite">
          {level === CUSTOM ? (
            <span className="text-warning">
              A mix of permissions that doesn’t match a level. Pick a level to tidy it up, or see
              the individual permissions below.
            </span>
          ) : (
            <span className="text-muted-foreground">{current?.summary}</span>
          )}
        </p>
        {area.extras.length > 0 && (
          <ul className="grid gap-2 border-t pt-3">
            {area.extras.map((extra) => {
              const id = `extra-${extra.key}`
              const on = permissions.includes(extra.key)
              const blocked =
                !on &&
                !canGive(withImplied([extra.key], implies).filter((k) => !permissions.includes(k)))
              return (
                <li key={extra.key} className="flex items-start justify-between gap-3">
                  <div className="grid gap-0.5">
                    <Label htmlFor={id}>{extra.label}</Label>
                    <span id={`${id}-desc`} className="text-sm text-muted-foreground">
                      {extra.summary}
                    </span>
                  </div>
                  <Switch
                    id={id}
                    checked={on}
                    disabled={readOnly || blocked}
                    aria-describedby={`${id}-desc`}
                    onCheckedChange={(v) =>
                      onChange(setExtra(permissions, area, extra.key, v, implies))
                    }
                  />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </li>
  )
}

/**
 * Every individual permission as a checkbox, for people who want the detail.
 * @param {{ permissions: string[], all: import('@/api/types').Permission[], readOnly: boolean, onChange: (next: string[]) => void, implies: Record<string, string[]>, canGive: (keys: string[]) => boolean }} props
 */
function PermissionDetail({ permissions, all, readOnly, onChange, implies, canGive }) {
  const set = new Set(permissions)
  // What each permission is needed by, so unticking a needed one is explained.
  const neededBy = (key) => [...set].filter((k) => implies[k]?.includes(key))
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {all.map((p) => {
        const id = `perm-${p.key}`
        const needers = neededBy(p.key)
        const locked = set.has(p.key) && needers.length > 0
        const blocked = !set.has(p.key) && !canGive([p.key])
        return (
          <li key={p.key} className="flex items-start gap-2 rounded-md border p-2.5">
            <Checkbox
              id={id}
              className="mt-0.5"
              checked={set.has(p.key)}
              disabled={readOnly || locked || blocked}
              onCheckedChange={(checked) =>
                onChange(
                  checked === true
                    ? withImplied([...permissions, p.key], implies)
                    : permissions.filter((k) => k !== p.key),
                )
              }
              aria-describedby={`${id}-desc`}
            />
            <div className="grid min-w-0 gap-0.5">
              <Label htmlFor={id} className="text-sm">
                {p.description}
              </Label>
              <span id={`${id}-desc`} className="font-mono text-xs break-all text-muted-foreground">
                {p.key}
                {locked && ' · needed by another permission'}
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The access editor: one row per area with levels, and the individual permissions folded away.
 * @param {object} props
 * @param {import('@/lib/access').AccessArea[]} props.areas
 * @param {Record<string, string[]>} props.implies
 * @param {import('@/api/types').Permission[]} props.allPermissions
 * @param {string[]} props.permissions
 * @param {(next: string[]) => void} props.onChange
 * @param {boolean} props.readOnly
 * @param {(keys: string[]) => boolean} props.canGive
 */
export function AccessEditor({
  areas,
  implies,
  allPermissions,
  permissions,
  onChange,
  readOnly,
  canGive,
}) {
  const [detail, setDetail] = useState(false)
  const available = areas.filter((a) => a.available !== false)
  const later = areas.filter((a) => a.available === false)

  return (
    <div className="grid gap-4">
      <ul className="grid gap-3" aria-label="Access by area">
        {available.map((area) => (
          <AreaRow
            key={area.key}
            area={area}
            permissions={permissions}
            onChange={onChange}
            implies={implies}
            readOnly={readOnly}
            canGive={canGive}
          />
        ))}
      </ul>
      {later.length > 0 && (
        <section aria-labelledby="later-title" className="grid gap-3">
          <h3 id="later-title" className="text-sm font-medium text-muted-foreground">
            For features coming later (no effect yet)
          </h3>
          <ul className="grid gap-3">
            {later.map((area) => (
              <AreaRow
                key={area.key}
                area={area}
                permissions={permissions}
                onChange={onChange}
                implies={implies}
                readOnly={readOnly}
                canGive={canGive}
              />
            ))}
          </ul>
        </section>
      )}
      <Collapsible open={detail} onOpenChange={setDetail}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="w-fit">
            <ChevronDown
              className={cn('transition-transform', detail && 'rotate-180')}
              aria-hidden="true"
            />
            {detail ? 'Hide' : 'Show'} individual permissions
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <PermissionDetail
            permissions={permissions}
            all={allPermissions}
            readOnly={readOnly}
            onChange={onChange}
            implies={implies}
            canGive={canGive}
          />
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
