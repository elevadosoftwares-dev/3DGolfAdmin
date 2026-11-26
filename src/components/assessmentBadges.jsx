import { Badge } from '@/components/ui/badge'
import { attemptOutcome, QUESTION_TYPES } from '@/lib/assessments'
import { cn } from '@/lib/utils'

const OUTCOME = {
  in_progress: {
    label: 'In progress',
    className: 'border-transparent bg-muted text-muted-foreground',
  },
  pending_review: {
    label: 'Needs grading',
    className: 'border-transparent bg-warning-soft text-warning',
  },
  passed: { label: 'Passed', className: 'border-transparent bg-success-soft text-success' },
  failed: { label: 'Failed', className: 'border-transparent bg-destructive/10 text-destructive' },
}

/**
 * Where an attempt stands: in progress, needs grading, passed or failed.
 * @param {{ attempt: Pick<import('@/api/types').Attempt, 'status' | 'passed'> }} props
 */
export function AttemptOutcomeBadge({ attempt }) {
  const s = OUTCOME[attemptOutcome(attempt)]
  return (
    <Badge variant="outline" className={cn(s.className)}>
      {s.label}
    </Badge>
  )
}

/** @param {{ type: import('@/api/types').QuestionType }} props */
export function QuestionTypeBadge({ type }) {
  return (
    <Badge variant="secondary" className="font-normal">
      {QUESTION_TYPES[type]?.label ?? type}
    </Badge>
  )
}

const GRANT = {
  active: { label: 'Not used yet', className: 'border-transparent bg-primary/10 text-primary' },
  used: { label: 'Used', className: 'border-transparent bg-success-soft text-success' },
  revoked: { label: 'Revoked', className: 'border-transparent bg-muted text-muted-foreground' },
  expired: { label: 'Expired', className: 'border-transparent bg-muted text-muted-foreground' },
}

/** @param {{ status: import('@/api/types').RetakeGrant['status'] }} props */
export function GrantStatusBadge({ status }) {
  const s = GRANT[status]
  return (
    <Badge variant="outline" className={cn(s?.className)}>
      {s?.label ?? status}
    </Badge>
  )
}
