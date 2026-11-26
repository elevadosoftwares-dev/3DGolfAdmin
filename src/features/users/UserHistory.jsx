import { useState } from 'react'
import { FormattedDate } from '@/components/FormattedDate'
import { Pagination } from '@/components/Pagination'
import { EmptyState, ErrorState } from '@/components/states'
import { Skeleton } from '@/components/ui/skeleton'
import { AuditDiff } from '@/features/audit/AuditDiff'
import { actionLabel } from '@/features/audit/auditFormat'
import { useUserHistory } from './hooks'

/** @param {{ userId: string }} props */
export function UserHistory({ userId }) {
  const [page, setPage] = useState(1)
  const { data, isPending, isError, error, refetch } = useUserHistory(userId, page, true)

  if (isPending) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Loading history">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    )
  }
  if (isError)
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load history" />
  if (data.data.length === 0) return <EmptyState title="No history yet" />

  return (
    <>
      <ol className="grid gap-3">
        {data.data.map((entry) => (
          <li key={entry.id} className="min-w-0 rounded-lg border p-3 sm:p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium wrap-anywhere">{actionLabel(entry.action)}</p>
              <p className="text-sm text-muted-foreground">
                <FormattedDate value={entry.createdAt} />
              </p>
            </div>
            <p className="mb-3 text-sm text-muted-foreground wrap-anywhere">
              By{' '}
              {entry.actor ? (
                <>
                  <span className="text-foreground">{entry.actor.name}</span> ({entry.actor.email})
                </>
              ) : (
                'a deleted user or the system'
              )}
            </p>
            {(entry.before || entry.after) && (
              <AuditDiff before={entry.before} after={entry.after} />
            )}
          </li>
        ))}
      </ol>
      <Pagination pagination={data.pagination} onPageChange={setPage} itemLabel="events" />
    </>
  )
}
