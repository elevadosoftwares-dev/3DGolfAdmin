import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/**
 * Card list that replaces a data table on phones. Pair it with the table:
 *
 *   <MobileList …/>                       // visible below `md`
 *   <div className="hidden md:block">…</div>  // the table, from `md` up
 *
 * Loading, error and empty states are passed in so both layouts show the same thing.
 *
 * @param {object} props
 * @param {string} props.label accessible name of the list, e.g. "Users"
 * @param {boolean} props.isPending
 * @param {import('react').ReactNode} [props.state] error or empty state to show instead of items
 * @param {import('react').ReactNode} [props.children] the <MobileListItem> elements
 * @param {boolean} [props.busy]
 */
export function MobileList({ label, isPending, state, children, busy }) {
  return (
    <div className="md:hidden" aria-busy={busy || undefined}>
      {isPending ? (
        <ul aria-label={`${label} (loading)`} className="grid gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} aria-hidden="true" className="grid gap-2 rounded-lg border bg-card p-4">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-5 w-1/3" />
            </li>
          ))}
        </ul>
      ) : state ? (
        <div className="rounded-lg border bg-card">{state}</div>
      ) : (
        <ul aria-label={label} className="grid gap-3">
          {children}
        </ul>
      )}
    </div>
  )
}

/**
 * One card. With `to`, the whole card is a link (large touch target).
 * @param {{ to?: string, className?: string, children: import('react').ReactNode }} props
 */
export function MobileListItem({ to, className, children }) {
  const body = 'grid min-w-0 gap-2 rounded-lg border bg-card p-4 text-card-foreground'
  if (!to) return <li className={cn(body, className)}>{children}</li>
  return (
    <li>
      <Link
        to={to}
        className={cn(
          body,
          'grid-cols-[1fr_auto] items-center transition-colors hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
          className,
        )}
      >
        <div className="grid min-w-0 gap-2">{children}</div>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  )
}
