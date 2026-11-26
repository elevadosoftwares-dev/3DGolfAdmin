import { Link } from 'react-router-dom'
import { CourseStatusBadge } from '@/components/contentBadges'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { Pagination } from '@/components/Pagination'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { plural } from '@/lib/content'
import { useAssessments } from './hooks'

const linkClass =
  'touch-target block truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:underline'

/** @param {{ a: import('@/api/types').Assessment }} props */
function PendingBadge({ a }) {
  if (!a.stats.pendingReview) return null
  return (
    <Badge variant="outline" className="border-transparent bg-warning-soft text-warning">
      {a.stats.pendingReview} to grade
    </Badge>
  )
}

/** @param {import('@/api/types').Assessment} a */
const passRate = (a) =>
  a.stats.passRate === null ? '–' : `${a.stats.passRate}% of ${a.stats.graded}`

/**
 * Assessments as phone cards and a desktop table.
 * @param {object} props
 * @param {object} props.params list params
 * @param {(page: number) => void} props.onPageChange
 * @param {boolean} [props.showCourse] default true
 * @param {string} props.emptyTitle
 * @param {string} [props.emptyDescription]
 */
export function AssessmentList({
  params,
  onPageChange,
  showCourse = true,
  emptyTitle,
  emptyDescription,
}) {
  const { data, isPending, isError, error, refetch, isFetching } = useAssessments(params)
  const columns = showCourse ? 6 : 5
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load assessments" />
  ) : data?.data.length === 0 ? (
    <EmptyState title={emptyTitle} description={emptyDescription} />
  ) : null

  return (
    <>
      <MobileList label="Assessments" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((a) => (
          <MobileListItem key={a.id} to={`/assessments/${a.id}`}>
            <span className="font-medium wrap-anywhere">{a.title}</span>
            {showCourse && (
              <span className="text-sm text-muted-foreground wrap-anywhere">
                {a.course.title ?? a.course.slug}
                {a.module?.title && ` · after ${a.module.title}`}
              </span>
            )}
            <span className="flex flex-wrap items-center gap-2">
              <CourseStatusBadge status={a.status} />
              <PendingBadge a={a} />
            </span>
            <span className="text-xs text-muted-foreground">
              {plural(a.questionCount, 'question')} · pass mark {a.passingScore}% · passed{' '}
              {passRate(a)}
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Assessment</TableHead>
              {showCourse && <TableHead>Course</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead>Questions</TableHead>
              <TableHead>Attempts</TableHead>
              <TableHead className="hidden lg:table-cell">Passed</TableHead>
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
                  <TableCell className="max-w-72">
                    <Link to={`/assessments/${a.id}`} className={linkClass}>
                      {a.title}
                    </Link>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.module?.title ? `After ${a.module.title}` : 'End of course'} · pass mark{' '}
                      {a.passingScore}%
                    </span>
                  </TableCell>
                  {showCourse && (
                    <TableCell className="max-w-56 truncate">
                      {a.course.title ?? a.course.slug}
                    </TableCell>
                  )}
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1">
                      <CourseStatusBadge status={a.status} />
                      <PendingBadge a={a} />
                    </span>
                  </TableCell>
                  <TableCell>{a.questionCount}</TableCell>
                  <TableCell>{a.stats.attempts}</TableCell>
                  <TableCell className="hidden lg:table-cell">{passRate(a)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        pagination={data?.pagination}
        onPageChange={onPageChange}
        itemLabel="assessments"
      />
    </>
  )
}
