import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * @param {object} props
 * @param {import('@/api/types').Pagination | undefined} props.pagination
 * @param {(page: number) => void} props.onPageChange
 * @param {string} [props.itemLabel] e.g. "users"
 */
export function Pagination({ pagination, onPageChange, itemLabel = 'results' }) {
  if (!pagination || pagination.total === 0) return null
  const { page, pageSize, total, totalPages } = pagination
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 px-1 py-3 text-sm"
    >
      <p className="text-muted-foreground" aria-live="polite">
        Showing {first}–{last} of {total} {itemLabel}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft aria-hidden="true" /> Previous
        </Button>
        <span className="tabular-nums">
          Page {page} of {Math.max(totalPages, 1)}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          Next <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
