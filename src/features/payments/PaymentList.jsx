import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePermission } from '@/auth/usePermission'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { Pagination } from '@/components/Pagination'
import { PaymentStatusBadge } from '@/components/paymentBadges'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { personName } from '@/lib/enrolments'
import { methodLabel } from '@/lib/payments'
import { Permissions } from '@/lib/permissions'
import { usePayments } from './hooks'
import { VoidPaymentDialog } from './VoidPaymentDialog'

const linkClass =
  'touch-target text-primary underline-offset-4 hover:underline focus-visible:underline'

/** What a payment was for: the course, or the retake fee of an assessment. */
function PaidFor({ payment, showCourse }) {
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  const course = payment.course.title ?? payment.course.slug
  const label =
    payment.purpose === 'retake_fee'
      ? `Retake fee · ${payment.assessment?.title ?? ''}`
      : showCourse
        ? course
        : 'Course'
  return (
    <span className="grid min-w-0">
      {payment.enrolmentId && canReadEnrolments ? (
        <Link to={`/enrolments/${payment.enrolmentId}`} className={`${linkClass} wrap-anywhere`}>
          {label}
        </Link>
      ) : (
        <span className="wrap-anywhere">{label}</span>
      )}
      {payment.purpose === 'retake_fee' && showCourse && (
        <span className="text-xs text-muted-foreground wrap-anywhere">{course}</span>
      )}
    </span>
  )
}

/** Online payments: a link to their order. */
function OrderLink({ order }) {
  if (!order) return null
  return (
    <Link to={`/orders/${order.id}`} className={`${linkClass} text-xs`}>
      Order {order.number}
    </Link>
  )
}

/** Status with what happened to the payment (used for a retake, voided and why). */
function StatusNote({ payment }) {
  return (
    <span className="grid justify-items-start gap-1">
      <PaymentStatusBadge status={payment.status} />
      <OrderLink order={payment.order} />
      {payment.voided && (
        <span className="text-xs text-muted-foreground wrap-anywhere">
          {payment.voided.reason}
          {payment.voided.by?.name && ` (${payment.voided.by.name})`}
        </span>
      )}
      {!payment.voided && payment.purpose === 'retake_fee' && (
        <span className="text-xs text-muted-foreground">
          {payment.usedFor ? (
            <Link to={`/attempts/${payment.usedFor.attemptId}`} className={linkClass}>
              Used for attempt {payment.usedFor.attemptNumber}
            </Link>
          ) : (
            'Not used yet'
          )}
        </span>
      )}
    </span>
  )
}

/**
 * Payments as phone cards and a desktop table, with Void for staff who manage payments.
 * @param {object} props
 * @param {import('@/api/endpoints/payments').PaymentListParams} props.params
 * @param {(page: number) => void} props.onPageChange
 * @param {boolean} [props.showStudent] default true
 * @param {boolean} [props.showCourse] default true
 * @param {string} props.emptyTitle
 * @param {string} [props.emptyDescription]
 */
export function PaymentList({
  params,
  onPageChange,
  showStudent = true,
  showCourse = true,
  emptyTitle,
  emptyDescription,
}) {
  const canManage = usePermission(Permissions.PAYMENTS_MANAGE)
  const { data, isPending, isError, error, refetch, isFetching } = usePayments(params)
  const [voiding, setVoiding] = useState(/** @type {import('@/api/types').Payment | null} */ (null))
  const columns = 4 + (showStudent ? 1 : 0) + (canManage ? 1 : 0) + 1
  // Online payments are refunded from their order, never voided here.
  const canVoid = (p) => canManage && p.status === 'paid' && !p.usedFor && !p.order

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load payments" />
  ) : data?.data.length === 0 ? (
    <EmptyState title={emptyTitle} description={emptyDescription} />
  ) : null

  const amount = (p) => formatMoney(p.amountMinor, p.currency)
  const voidButton = (p) => (
    <Button variant="outline" size="sm" onClick={() => setVoiding(p)}>
      Void
      <span className="sr-only">
        {' '}
        payment of {amount(p)} from {personName(p.student)}
      </span>
    </Button>
  )

  return (
    <>
      <MobileList label="Payments" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((p) => (
          <MobileListItem key={p.id}>
            <span className="flex flex-wrap items-baseline justify-between gap-2">
              <span
                className={`text-lg font-semibold ${p.voided ? 'text-muted-foreground line-through' : ''}`}
              >
                {amount(p)}
              </span>
              <span className="text-sm text-muted-foreground">
                <FormattedDate value={p.paidAt} options={DATE_ONLY} />
              </span>
            </span>
            {showStudent && (
              <span className="grid">
                <span className="font-medium wrap-anywhere">{personName(p.student)}</span>
                <span className="text-sm text-muted-foreground wrap-anywhere">
                  {p.student.email}
                </span>
              </span>
            )}
            <span className="text-sm">
              <PaidFor payment={p} showCourse={showCourse} />
            </span>
            <span className="text-sm text-muted-foreground wrap-anywhere">
              {methodLabel(p.method)}
              {p.reference && ` · ${p.reference}`}
            </span>
            {p.note && <span className="text-sm wrap-anywhere">{p.note}</span>}
            <StatusNote payment={p} />
            {canVoid(p) && <span>{voidButton(p)}</span>}
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden min-w-0 rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Received</TableHead>
              {showStudent && <TableHead>Student</TableHead>}
              <TableHead>For</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="hidden xl:table-cell">Reference</TableHead>
              <TableHead>Status</TableHead>
              {canManage && (
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              data.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="whitespace-nowrap">
                    <FormattedDate value={p.paidAt} options={DATE_ONLY} />
                    <span className="block text-xs text-muted-foreground">
                      {p.recordedBy?.name ? `by ${p.recordedBy.name}` : ''}
                    </span>
                  </TableCell>
                  {showStudent && (
                    <TableCell className="max-w-56">
                      <span className="block truncate font-medium">{personName(p.student)}</span>
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={p.student.email}
                      >
                        {p.student.email}
                      </span>
                    </TableCell>
                  )}
                  <TableCell className="max-w-64">
                    <PaidFor payment={p} showCourse={showCourse} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <span
                      className={`font-medium tabular-nums ${p.voided ? 'text-muted-foreground line-through' : ''}`}
                    >
                      {amount(p)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {methodLabel(p.method)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden max-w-48 xl:table-cell">
                    <span className="block truncate" title={p.reference ?? undefined}>
                      {p.reference ?? '–'}
                    </span>
                    {p.note && (
                      <span className="block truncate text-xs text-muted-foreground" title={p.note}>
                        {p.note}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-48">
                    <StatusNote payment={p} />
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">{canVoid(p) && voidButton(p)}</TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination pagination={data?.pagination} onPageChange={onPageChange} itemLabel="payments" />
      <VoidPaymentDialog payment={voiding} onOpenChange={(open) => !open && setVoiding(null)} />
    </>
  )
}
