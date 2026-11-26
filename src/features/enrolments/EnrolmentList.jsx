import { Link } from 'react-router-dom'
import { EnrolmentStatusBadge, ProgressBar } from '@/components/enrolmentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { EnrolmentPaymentBadge } from '@/components/paymentBadges'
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
import { DATE_ONLY } from '@/lib/dates'
import { personName } from '@/lib/enrolments'
import { useEnrolments } from './hooks'

const linkClass =
  'touch-target block truncate text-primary underline-offset-4 hover:underline focus-visible:underline'

/** @param {{ enrolment: import('@/api/types').Enrolment }} props */
function Expiry({ enrolment }) {
  if (enrolment.status === 'revoked') {
    return (
      <span className="text-muted-foreground">
        Revoked <FormattedDate value={enrolment.revokedAt} options={DATE_ONLY} />
      </span>
    )
  }
  return <FormattedDate value={enrolment.expiresAt} options={DATE_ONLY} fallback="Never" />
}

/**
 * Enrolments as phone cards and a desktop table.
 * @param {object} props
 * @param {import('@/api/endpoints/enrolments').EnrolmentListParams} props.params
 * @param {(page: number) => void} props.onPageChange
 * @param {boolean} [props.showStudent] default true
 * @param {boolean} [props.showCourse] default true
 * @param {string} props.emptyTitle
 * @param {string} [props.emptyDescription]
 * @param {import('react').ReactNode} [props.emptyAction]
 */
export function EnrolmentList({
  params,
  onPageChange,
  showStudent = true,
  showCourse = true,
  emptyTitle,
  emptyDescription,
  emptyAction,
}) {
  const { data, isPending, isError, error, refetch, isFetching } = useEnrolments(params)
  const columns = 5 + (showStudent ? 1 : 0) + (showCourse ? 1 : 0)

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load enrolments" />
  ) : data?.data.length === 0 ? (
    <EmptyState title={emptyTitle} description={emptyDescription}>
      {emptyAction}
    </EmptyState>
  ) : null

  // The detail link sits on the first visible column.
  const title = (e) => (showStudent ? personName(e.student) : (e.course.title ?? e.course.slug))

  return (
    <>
      <MobileList label="Enrolments" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((e) => (
          <MobileListItem key={e.id} to={`/enrolments/${e.id}`}>
            <span className="font-medium wrap-anywhere">{title(e)}</span>
            {showStudent && (
              <span className="text-sm text-muted-foreground wrap-anywhere">{e.student.email}</span>
            )}
            {showStudent && showCourse && (
              <span className="text-sm wrap-anywhere">{e.course.title ?? e.course.slug}</span>
            )}
            <span className="flex flex-wrap items-center gap-1">
              <EnrolmentStatusBadge status={e.status} completed={Boolean(e.completedAt)} />
              <EnrolmentPaymentBadge payment={e.payment} />
            </span>
            <ProgressBar progress={e.progress} className="max-w-64" />
            <span className="text-xs text-muted-foreground">
              Access ends: <Expiry enrolment={e} />
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              {showStudent && <TableHead>Student</TableHead>}
              {showCourse && <TableHead>Course</TableHead>}
              <TableHead>Status</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead className="w-44">Progress</TableHead>
              <TableHead>Access ends</TableHead>
              <TableHead className="hidden xl:table-cell">Last active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              data.data.map((e) => (
                <TableRow key={e.id}>
                  {showStudent && (
                    <TableCell className="max-w-56">
                      <Link to={`/enrolments/${e.id}`} className={`${linkClass} font-medium`}>
                        {personName(e.student)}
                      </Link>
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={e.student.email}
                      >
                        {e.student.email}
                      </span>
                    </TableCell>
                  )}
                  {showCourse && (
                    <TableCell className="max-w-56">
                      {showStudent ? (
                        <span className="block truncate" title={e.course.title ?? e.course.slug}>
                          {e.course.title ?? e.course.slug}
                        </span>
                      ) : (
                        <Link to={`/enrolments/${e.id}`} className={`${linkClass} font-medium`}>
                          {e.course.title ?? e.course.slug}
                        </Link>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <EnrolmentStatusBadge status={e.status} completed={Boolean(e.completedAt)} />
                  </TableCell>
                  <TableCell>
                    <EnrolmentPaymentBadge payment={e.payment} withAmount />
                  </TableCell>
                  <TableCell>
                    <ProgressBar progress={e.progress} />
                  </TableCell>
                  <TableCell>
                    <Expiry enrolment={e} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <FormattedDate value={e.lastAccessedAt} fallback="Not yet" />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        pagination={data?.pagination}
        onPageChange={onPageChange}
        itemLabel="enrolments"
      />
    </>
  )
}
