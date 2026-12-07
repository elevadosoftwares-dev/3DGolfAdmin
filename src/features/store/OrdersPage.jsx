import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import { useTimeZone } from '@/auth/authContext'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { OrderStatusBadge } from '@/components/storeBadges'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { formatMoney } from '@/lib/content'
import { zonedStartOfDayISO } from '@/lib/dates'
import { personName } from '@/lib/enrolments'
import { ORDER_STATUS_OPTIONS } from '@/lib/store'
import { useOrders } from './hooks'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)
const linkClass =
  'touch-target font-medium text-primary underline-offset-4 hover:underline focus-visible:underline'

/** "Swing basics" or "Swing basics + 2 more". */
const coursesText = (order) =>
  order.items.length <= 1
    ? (order.items[0]?.title ?? '–')
    : `${order.items[0].title} + ${order.items.length - 1} more`

/** Total charged, with what was refunded. */
function Amount({ order }) {
  return (
    <>
      <span className="font-medium tabular-nums">
        {formatMoney(order.totalMinor, order.currency)}
      </span>
      {order.refundedMinor > 0 && (
        <span className="block text-xs text-muted-foreground">
          {formatMoney(order.refundedMinor, order.currency)} refunded
        </span>
      )}
      {order.couponCode && (
        <span className="block text-xs text-muted-foreground">Coupon {order.couponCode}</span>
      )}
    </>
  )
}

/** Tells staff when checkout can't take real payments here. */
function OnlineNotice({ online }) {
  if (!online || (online.enabled && !online.testMode)) return null
  return (
    <Alert className="mb-4">
      <Info aria-hidden="true" />
      <AlertDescription>
        {online.testMode
          ? 'Test mode: checkout marks orders as paid without taking money, and refunds are only recorded here. Never use test mode on the live site.'
          : 'Online payments are switched off: students can browse the catalogue but can’t check out. Add the Stripe keys to the API settings to take payments.'}
      </AlertDescription>
    </Alert>
  )
}

/** `/orders`: courses bought online, newest first. */
export function OrdersPage() {
  const { get, getPage, update } = useUrlParams()
  const timeZone = useTimeZone()
  const filters = {
    q: get('q'),
    status: pick(get('status'), ORDER_STATUS_OPTIONS),
    from: isDate(get('from')) ? get('from') : '',
    to: isDate(get('to')) ? get('to') : '',
  }
  const rangeError = Boolean(filters.from && filters.to && filters.from > filters.to)
  const hasFilters = Object.values(filters).some(Boolean)
  const params = {
    ...compact({
      ...filters,
      from: filters.from ? zonedStartOfDayISO(filters.from, timeZone) : undefined,
      to: filters.to ? zonedStartOfDayISO(filters.to, timeZone, 1) : undefined,
    }),
    page: getPage(),
    pageSize: 20,
  }
  const { data, isPending, isError, error, refetch, isFetching } = useOrders(params)

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load orders" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No orders match these filters' : 'No orders yet'}
      description={
        hasFilters
          ? 'Try a different search or clear the filters.'
          : 'Orders appear here when students buy courses online.'
      }
    />
  ) : null
  const columns = 5

  return (
    <>
      <PageHeader
        title="Orders"
        description="Courses bought online. Students are enrolled automatically once they pay."
      />
      <OnlineNotice online={data?.online} />

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter orders"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search orders by number, student name or email"
            placeholder="Order number, name or email"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="All statuses"
          options={ORDER_STATUS_OPTIONS}
          onChange={(status) => update({ status })}
          className="col-span-2 sm:col-auto"
        />
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
            Ordered from
          </Label>
          <Input
            id="filter-from"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update({ from: e.target.value })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'range-error' : undefined}
          />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
            To (inclusive)
          </Label>
          <Input
            id="filter-to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update({ to: e.target.value })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'range-error' : undefined}
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, status: null, from: null, to: null })}
          >
            Clear filters
          </Button>
        )}
      </div>

      {rangeError ? (
        <p id="range-error" role="alert" className="mb-4 text-sm font-medium text-destructive">
          The “from” date must be on or before the “to” date.
        </p>
      ) : (
        <>
          <MobileList label="Orders" isPending={isPending} state={state} busy={isFetching}>
            {data?.data.map((order) => (
              <MobileListItem key={order.id} to={`/orders/${order.id}`}>
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">{order.number}</span>
                  <OrderStatusBadge status={order.status} />
                </span>
                <span className="grid">
                  <span className="font-medium wrap-anywhere">{personName(order.student)}</span>
                  <span className="text-sm text-muted-foreground wrap-anywhere">
                    {order.student.email}
                  </span>
                </span>
                <span className="text-sm wrap-anywhere">{coursesText(order)}</span>
                <span className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span>
                    <Amount order={order} />
                  </span>
                  <span className="text-muted-foreground">
                    <FormattedDate value={order.createdAt} />
                  </span>
                </span>
              </MobileListItem>
            ))}
          </MobileList>

          <div className="hidden min-w-0 rounded-lg border md:block" aria-busy={isFetching}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Courses</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPending ? (
                  <TableSkeletonRows columns={columns} />
                ) : state ? (
                  <TableMessageRow columns={columns}>{state}</TableMessageRow>
                ) : (
                  data.data.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="whitespace-nowrap">
                        <Link to={`/orders/${order.id}`} className={linkClass}>
                          {order.number}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          <FormattedDate value={order.createdAt} />
                        </span>
                      </TableCell>
                      <TableCell className="max-w-56">
                        <span className="block truncate font-medium">
                          {personName(order.student)}
                        </span>
                        <span
                          className="block truncate text-xs text-muted-foreground"
                          title={order.student.email}
                        >
                          {order.student.email}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-64">
                        <span
                          className="block truncate"
                          title={order.items.map((i) => i.title).join(', ')}
                        >
                          {coursesText(order)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Amount order={order} />
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <Pagination
            pagination={data?.pagination}
            onPageChange={(page) => update({ page }, { resetPage: false })}
            itemLabel="orders"
          />
        </>
      )}
    </>
  )
}
