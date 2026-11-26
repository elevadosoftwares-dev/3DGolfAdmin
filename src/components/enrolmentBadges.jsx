import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const STATUS = {
  active: { label: 'Active', className: 'border-transparent bg-success-soft text-success' },
  expired: { label: 'Expired', className: 'border-transparent bg-warning-soft text-warning' },
  revoked: { label: 'Revoked', className: 'border-transparent bg-destructive/10 text-destructive' },
}

/**
 * Access state of an enrolment, plus "Completed" when the student has finished.
 * @param {{ status: import('@/api/types').EnrolmentStatus, completed?: boolean }} props
 */
export function EnrolmentStatusBadge({ status, completed }) {
  const s = STATUS[status] ?? { label: status, className: '' }
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant="outline" className={cn(s.className)}>
        {s.label}
      </Badge>
      {completed && (
        <Badge variant="outline" className="border-transparent bg-primary/10 text-primary">
          Completed
        </Badge>
      )}
    </span>
  )
}

/**
 * A slim progress bar with its percentage.
 * @param {{ progress: import('@/api/types').ProgressSummary, className?: string, showCount?: boolean }} props
 */
export function ProgressBar({ progress, className, showCount = false }) {
  const { percent, completedLessons, totalLessons } = progress
  const text = showCount
    ? `${percent}% · ${completedLessons} of ${totalLessons} lessons`
    : `${percent}%`
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <span
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${completedLessons} of ${totalLessons} lessons completed`}
        className="h-2 w-full min-w-12 overflow-hidden rounded-full bg-muted"
      >
        <span
          className="block h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{text}</span>
    </span>
  )
}
