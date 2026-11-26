import { arrayChanges, diffRows, formatValue } from './auditFormat'

/**
 * Before/after values of an audit entry.
 * @param {{ before: Record<string, unknown> | null, after: Record<string, unknown> | null }} props
 */
export function AuditDiff({ before, after }) {
  const rows = diffRows(before, after)
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No field changes were recorded.</p>
  }

  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Changed values</caption>
      <thead>
        <tr className="text-left text-muted-foreground">
          <th scope="col" className="py-1 pr-4 font-medium">
            Field
          </th>
          <th scope="col" className="py-1 pr-4 font-medium">
            Before
          </th>
          <th scope="col" className="py-1 font-medium">
            After
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const changes = arrayChanges(row.before, row.after)
          return (
            <tr key={row.key} className="border-t align-top">
              <th scope="row" className="py-1.5 pr-4 font-mono text-xs font-normal wrap-anywhere">
                {row.key}
              </th>
              {changes ? (
                <td colSpan={2} className="py-1.5">
                  {changes.added.length === 0 && changes.removed.length === 0 ? (
                    <span className="text-muted-foreground">No change</span>
                  ) : (
                    <ul className="grid gap-0.5">
                      {changes.added.map((item) => (
                        <li key={`+${item}`} className="text-success wrap-anywhere">
                          <span aria-hidden="true">+ </span>
                          <span className="sr-only">Added </span>
                          {item}
                        </li>
                      ))}
                      {changes.removed.map((item) => (
                        <li key={`-${item}`} className="text-destructive wrap-anywhere">
                          <span aria-hidden="true">− </span>
                          <span className="sr-only">Removed </span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              ) : (
                <>
                  <td className="py-1.5 pr-4 wrap-anywhere text-destructive">
                    <del className="no-underline">{formatValue(row.before)}</del>
                  </td>
                  <td className="py-1.5 wrap-anywhere text-success">
                    <ins className="no-underline">{formatValue(row.after)}</ins>
                  </td>
                </>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
