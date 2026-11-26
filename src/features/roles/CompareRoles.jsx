import { levelLabel, levelOf, levelStrength } from '@/lib/access'
import { StrengthMeter } from './StrengthMeter'

/**
 * Every staff role side by side: one row per area, one column per role.
 * @param {{ roles: import('@/api/types').Role[], areas: import('@/lib/access').AccessArea[], onOpen: (name: string) => void }} props
 */
export function CompareRoles({ roles, areas, onOpen }) {
  return (
    <div
      className="min-w-0 overflow-x-auto rounded-lg border"
      tabIndex={0}
      aria-label="Roles compared"
    >
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <caption className="sr-only">Access level of each staff role in each area</caption>
        <thead>
          <tr className="border-b bg-muted/50">
            <th scope="col" className="sticky left-0 z-10 bg-muted/95 p-3 text-left font-medium">
              Area
            </th>
            {roles.map((r) => (
              <th key={r.name} scope="col" className="p-3 text-left font-medium">
                <button
                  type="button"
                  onClick={() => onOpen(r.name)}
                  className="touch-target text-primary underline-offset-4 hover:underline"
                >
                  {r.label}
                </button>
                <span className="block text-xs font-normal text-muted-foreground">
                  {r.userCount} {r.userCount === 1 ? 'person' : 'people'}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {areas.map((area) => (
            <tr key={area.key} className="border-b last:border-0">
              <th scope="row" className="sticky left-0 z-10 bg-card p-3 text-left font-normal">
                <span className="font-medium">{area.label}</span>
                {area.available === false && (
                  <span className="block text-xs text-muted-foreground">Coming later</span>
                )}
              </th>
              {roles.map((r) => {
                const level = r.fullAccess
                  ? area.levels[area.levels.length - 1].key
                  : levelOf(area, r.permissions)
                const extras = area.extras.filter(
                  (e) => r.fullAccess || r.permissions.includes(e.key),
                )
                return (
                  <td key={r.name} className="p-3 align-top">
                    <StrengthMeter
                      value={levelStrength(area, level)}
                      label={levelLabel(area, level)}
                    />
                    {extras.map((e) => (
                      <span key={e.key} className="mt-1 block text-xs text-muted-foreground">
                        + {e.label}
                      </span>
                    ))}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
