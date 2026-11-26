import { Link } from 'react-router-dom'
import { AttemptOutcomeBadge } from '@/components/assessmentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { Pagination } from '@/components/Pagination'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatPercent } from '@/lib/assessments'
import { personName } from '@/lib/enrolments'
import { useAttempts } from './hooks'

const linkClass =
  'touch-target block truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:underline'

/** @param {{ a: import('@/api/types').Attempt }} props */
function Score({ a }) {
  if (a.status !== 'graded') return <span className="text-muted-foreground">–</span>
  return (
    <span>
      {formatPercent(a.scorePercent)}{' '}
      <span className="text-xs text-muted-foreground">
        ({a.scorePoints}/{a.maxPoints})
      </span>
    </span>
  )
}

/** @param {{ a: import('@/api/types').Attempt }} props */
function AttemptLabel({ a }) {
  return (
    <>
      Attempt {a.attemptNumber}
      {a.isRetake && ' · retake'}
      {a.timedOut && ' · time ran out'}
      {a.retakeGrantId && ' · override'}
    </>
  )
}

/**
 * Attempts as phone cards and a desktop table. The link opens the attempt (grading page).
 * @param {object} props
 * @param {import('@/api/endpoints/assessments').AttemptListParams} props.params
 * @param {(page: number) => void} props.onPageChange
 * @param {boolean} [props.showStudent] default true
 * @param {boolean} [props.showAssessment] default true
 * @param {string} props.emptyTitle
 * @param {string} [props.emptyDescription]
 */
export function AttemptList({
  params,
  onPageChange,
  showStudent = true,
  showAssessment = true,
  emptyTitle,
  emptyDescription,
}) {
  const { data, isPending, isError, error, refetch, isFetching } = useAttempts(params)
  const columns = 4 + (showStudent ? 1 : 0) + (showAssessment ? 1 : 0)
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load attempts" />
  ) : data?.data.length === 0 ? (
    <EmptyState title={emptyTitle} description={emptyDescription} />
  ) : null
  const title = (a) =>
    showStudent
      ? personName(a.student)
      : showAssessment
        ? a.assessment.title
        : `Attempt ${a.attemptNumber}`

  return (
    <>
      <MobileList label="Attempts" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((a) => (
          <MobileListItem key={a.id} to={`/attempts/${a.id}`}>
            <span className="font-medium wrap-anywhere">{title(a)}</span>
            {showStudent && showAssessment && (
              <span className="text-sm wrap-anywhere">{a.assessment.title}</span>
            )}
            <span className="flex flex-wrap items-center gap-2">
              <AttemptOutcomeBadge attempt={a} />
              <Score a={a} />
            </span>
            <span className="text-xs text-muted-foreground">
              <AttemptLabel a={a} /> ·{' '}
              {a.submittedAt ? (
                <>
                  submitted <FormattedDate value={a.submittedAt} />
                </>
              ) : (
                <>
                  started <FormattedDate value={a.startedAt} />
                </>
              )}
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              {showStudent && <TableHead>Student</TableHead>}
              {showAssessment && <TableHead>Assessment</TableHead>}
              <TableHead>Attempt</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Submitted</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              data.data.map((a) => (
                <TableRow key={a.id}>
                  {showStudent && (
                    <TableCell className="max-w-56">
                      <Link to={`/attempts/${a.id}`} className={linkClass}>
                        {personName(a.student)}
                      </Link>
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={a.student.email}
                      >
                        {a.student.email}
                      </span>
                    </TableCell>
                  )}
                  {showAssessment && (
                    <TableCell className="max-w-64">
                      {showStudent ? (
                        <span className="block truncate" title={a.assessment.title}>
                          {a.assessment.title}
                        </span>
                      ) : (
                        <Link to={`/attempts/${a.id}`} className={linkClass}>
                          {a.assessment.title}
                        </Link>
                      )}
                      <span className="block truncate text-xs text-muted-foreground">
                        {a.course.title ?? a.course.slug}
                      </span>
                    </TableCell>
                  )}
                  <TableCell className="text-sm">
                    {showStudent || showAssessment ? (
                      <AttemptLabel a={a} />
                    ) : (
                      <Link to={`/attempts/${a.id}`} className={linkClass}>
                        <AttemptLabel a={a} />
                      </Link>
                    )}
                  </TableCell>
                  <TableCell>
                    <AttemptOutcomeBadge attempt={a} />
                  </TableCell>
                  <TableCell>
                    <Score a={a} />
                  </TableCell>
                  <TableCell>
                    <FormattedDate value={a.submittedAt} fallback="Not yet" />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination pagination={data?.pagination} onPageChange={onPageChange} itemLabel="attempts" />
    </>
  )
}
