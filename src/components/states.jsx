import { AlertCircle, Inbox, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { TableCell, TableRow } from '@/components/ui/table'
import { toApiError } from '@/api/errors'

/**
 * @param {{ title: string, description?: string, children?: import('react').ReactNode }} props
 */
export function EmptyState({ title, description, children }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <Inbox className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium">{title}</p>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      {children}
    </div>
  )
}

/**
 * Error state with the API message and a retry button.
 * @param {{ error: unknown, onRetry?: () => void, title?: string }} props
 */
export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  const apiError = toApiError(error)
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <AlertCircle className="size-8 text-destructive" aria-hidden="true" />
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{apiError.message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
          <RotateCw aria-hidden="true" /> Try again
        </Button>
      )}
    </div>
  )
}

/**
 * Skeleton rows for a loading table.
 * @param {{ columns: number, rows?: number }} props
 */
export function TableSkeletonRows({ columns, rows = 5 }) {
  return Array.from({ length: rows }, (_, r) => (
    <TableRow key={r} aria-hidden="true">
      {Array.from({ length: columns }, (_, c) => (
        <TableCell key={c}>
          <Skeleton className="h-5 w-full max-w-40" />
        </TableCell>
      ))}
    </TableRow>
  ))
}

/**
 * A table row spanning all columns, for empty/error states.
 * @param {{ columns: number, children: import('react').ReactNode }} props
 */
export function TableMessageRow({ columns, children }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columns} className="p-0">
        {children}
      </TableCell>
    </TableRow>
  )
}
