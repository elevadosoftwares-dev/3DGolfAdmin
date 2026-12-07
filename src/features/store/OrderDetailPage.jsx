import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, Undo2 } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { FormattedDate } from '@/components/FormattedDate'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { OrderStatusBadge } from '@/components/storeBadges'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney } from '@/lib/content'
import { personName } from '@/lib/enrolments'
import { Permissions } from '@/lib/permissions'
import { isRefundable, ORDER_STATUS_HELP } from '@/lib/store'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { useOrder } from './hooks'
import { RefundOrderDialog } from './RefundOrderDialog'

const linkClass = 'touch-target text-primary underline-offset-4 hover:underline'

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Detail({ label, children }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}

/** One line of the money summary. */
function Line({ label, value, strong, muted }) {
  return (
    <div className={`flex justify-between gap-4 ${muted ? 'text-muted-foreground' : ''}`}>
      <dt>{label}</dt>
      <dd className={`tabular-nums ${strong ? 'font-semibold' : ''}`}>{value}</dd>
    </div>
  )
}

/** The courses in the order with their prices, and the totals. */
function ItemsCard({ order }) {
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  const money = (minor) => formatMoney(minor, order.currency)
  const hasDiscount = order.discountMinor > 0
  const enrolment = (item) =>
    item.enrolmentId && canReadEnrolments ? (
      <Link to={`/enrolments/${item.enrolmentId}`} className={linkClass}>
        View enrolment
      </Link>
    ) : (
      <span className="text-muted-foreground">{item.enrolmentId ? 'Enrolled' : 'Not yet'}</span>
    )
  const title = (item) =>
    canReadCourses ? (
      <Link to={`/courses/${item.courseId}`} className={`${linkClass} wrap-anywhere`}>
        {item.title}
      </Link>
    ) : (
      <span className="wrap-anywhere">{item.title}</span>
    )

  return (
    <Card className="h-fit min-w-0">
      <CardHeader>
        <CardTitle className="text-base">
          {order.items.length === 1 ? '1 course' : `${order.items.length} courses`}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {/* Phones: one block per course. */}
        <ul className="grid gap-3 sm:hidden" aria-label="Courses in this order">
          {order.items.map((item) => (
            <li key={item.courseId} className="grid gap-1 rounded-md border p-3 text-sm">
              {title(item)}
              <span className="tabular-nums">
                {money(item.amountMinor)}
                {item.discountMinor > 0 && (
                  <span className="text-muted-foreground">
                    {' '}
                    (was {money(item.unitAmountMinor)})
                  </span>
                )}
              </span>
              {enrolment(item)}
            </li>
          ))}
        </ul>
        <div className="hidden sm:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead className="text-right">Price</TableHead>
                {hasDiscount && <TableHead className="text-right">Discount</TableHead>}
                <TableHead className="text-right">Paid</TableHead>
                <TableHead>Access</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((item) => (
                <TableRow key={item.courseId}>
                  <TableCell className="max-w-64 whitespace-normal">{title(item)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(item.unitAmountMinor)}
                  </TableCell>
                  {hasDiscount && (
                    <TableCell className="text-right tabular-nums">
                      {item.discountMinor ? `−${money(item.discountMinor)}` : '–'}
                    </TableCell>
                  )}
                  <TableCell className="text-right font-medium tabular-nums">
                    {money(item.amountMinor)}
                  </TableCell>
                  <TableCell>{enrolment(item)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <dl className="ml-auto grid w-full max-w-xs gap-1 text-sm">
          <Line label="Subtotal" value={money(order.subtotalMinor)} />
          {hasDiscount && (
            <Line
              label={`Coupon ${order.couponCode ?? ''}`.trim()}
              value={`−${money(order.discountMinor)}`}
            />
          )}
          {order.taxMinor > 0 && <Line label="Tax" value={money(order.taxMinor)} />}
          <Line label="Total" value={money(order.totalMinor)} strong />
          {order.refundedMinor > 0 && (
            <>
              <Line label="Refunded" value={`−${money(order.refundedMinor)}`} muted />
              <Line label="Kept" value={money(order.totalMinor - order.refundedMinor)} strong />
            </>
          )}
        </dl>
      </CardContent>
    </Card>
  )
}

/** `/orders/:id`: one order, its courses and payment, with Refund. */
export function OrderDetailPage() {
  const { id } = useParams()
  const canManage = usePermission(Permissions.PAYMENTS_MANAGE)
  const canReadUsers = usePermission(Permissions.USERS_READ)
  const { data: order, isPending, isError, error, refetch } = useOrder(id)
  const [refunding, setRefunding] = useState(false)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading order">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (isError) {
    const code = toApiError(error).code
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load the order" />
  }

  const { student } = order
  const testPayment = order.paymentReference?.startsWith('test_')

  return (
    <>
      <Link
        to="/orders"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Orders
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>{order.number}</span>
            <OrderStatusBadge status={order.status} />
          </span>
        }
        description={
          <span className="wrap-anywhere">
            {personName(student)} · <FormattedDate value={order.createdAt} />
          </span>
        }
        actions={
          <>
            {order.receiptUrl && (
              <Button variant="outline" asChild>
                <a href={order.receiptUrl} target="_blank" rel="noreferrer noopener">
                  <ExternalLink aria-hidden="true" /> Stripe receipt
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </Button>
            )}
            {canManage && isRefundable(order) && (
              <Button variant="outline" onClick={() => setRefunding(true)}>
                <Undo2 aria-hidden="true" /> Refund
              </Button>
            )}
          </>
        }
      />
      {order.status === 'failed' ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>
            {ORDER_STATUS_HELP.failed}
            {order.failureReason && ` Stripe said: ${order.failureReason}`}
          </AlertDescription>
        </Alert>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">{ORDER_STATUS_HELP[order.status]}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Order</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4">
              <Detail label="Student">
                {canReadUsers ? (
                  <Link className={linkClass} to={`/users/${student.id}`}>
                    {personName(student)}
                  </Link>
                ) : (
                  personName(student)
                )}
                <span className="block text-sm text-muted-foreground">{student.email}</span>
              </Detail>
              <Detail label="Ordered">
                <FormattedDate value={order.createdAt} />
              </Detail>
              {order.paidAt && (
                <Detail label="Paid">
                  <FormattedDate value={order.paidAt} />
                </Detail>
              )}
              {order.refundedAt && (
                <Detail label="Last refund">
                  <FormattedDate value={order.refundedAt} />
                </Detail>
              )}
              {order.couponCode && (
                <Detail label="Coupon">
                  <span className="font-mono">{order.couponCode}</span>
                </Detail>
              )}
              {order.paymentReference && (
                <Detail label="Stripe payment">
                  <span className="font-mono text-sm">{order.paymentReference}</span>
                  {testPayment && (
                    <span className="block text-sm text-muted-foreground">
                      Test mode: no money was taken.
                    </span>
                  )}
                </Detail>
              )}
            </dl>
          </CardContent>
        </Card>
        <ItemsCard order={order} />
      </div>
      <RefundOrderDialog order={order} open={refunding} onOpenChange={setRefunding} />
    </>
  )
}
