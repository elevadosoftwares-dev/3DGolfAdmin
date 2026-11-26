import { exportPayments } from '@/api/endpoints/payments'
import { useTimeZone } from '@/auth/authContext'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { FilterSelect } from '@/components/FilterSelect'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { formatMoney } from '@/lib/content'
import { zonedStartOfDayISO } from '@/lib/dates'
import { PAYMENT_FILTERS, PAYMENT_METHOD_OPTIONS } from '@/lib/payments'
import { useCourses } from '@/features/courses/hooks'
import { usePayments } from './hooks'
import { PaymentList } from './PaymentList'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Sum of the matching payments, per currency (voided ones left out by the API). */
function Totals({ params }) {
  const { data } = usePayments(params)
  if (!data) return null
  const totals = data.totals ?? []
  return (
    <p className="mb-4 text-sm" role="status">
      <span className="text-muted-foreground">Total received: </span>
      {totals.length === 0 ? (
        <span className="font-medium">nothing</span>
      ) : (
        totals.map((t, i) => (
          <span key={t.currency}>
            {i > 0 && ' · '}
            <span className="font-semibold tabular-nums">
              {formatMoney(t.amountMinor, t.currency)}
            </span>
            <span className="text-muted-foreground">
              {' '}
              ({t.count} payment{t.count === 1 ? '' : 's'})
            </span>
          </span>
        ))
      )}
    </p>
  )
}

/** `/payments`: every payment recorded by staff, with filters, totals and CSV export. */
export function PaymentsPage() {
  const { get, getPage, update } = useUrlParams()
  const timeZone = useTimeZone()
  const { data: courseData } = useCourses({ sort: 'title', pageSize: 100 })
  const courseOptions = (courseData?.data ?? [])
    .filter((c) => c.status !== 'draft')
    .map((c) => ({ value: c.id, label: c.title ?? c.slug }))

  const filters = {
    q: get('q'),
    purpose: pick(get('purpose'), PAYMENT_FILTERS.purpose),
    status: pick(get('status'), PAYMENT_FILTERS.status),
    method: pick(get('method'), PAYMENT_METHOD_OPTIONS),
    courseId: get('courseId'),
    from: isDate(get('from')) ? get('from') : '',
    to: isDate(get('to')) ? get('to') : '',
  }
  const sort = pick(get('sort'), PAYMENT_FILTERS.sort) || 'newest'
  const rangeError = Boolean(filters.from && filters.to && filters.from > filters.to)
  const hasFilters = Object.values(filters).some(Boolean)
  // Days are in the admin's time zone; "to" is inclusive here and exclusive in the API.
  const apiFilters = compact({
    ...filters,
    from: filters.from ? zonedStartOfDayISO(filters.from, timeZone) : undefined,
    to: filters.to ? zonedStartOfDayISO(filters.to, timeZone, 1) : undefined,
    sort,
  })
  const params = { ...apiFilters, page: getPage(), pageSize: 20 }

  return (
    <>
      <PageHeader
        title="Payments"
        description="Money received by bank transfer, cash or card machine, and free places, recorded by staff."
        actions={
          <ExportCsvButton
            exportFn={exportPayments}
            params={apiFilters}
            fallbackName="payments.csv"
          />
        }
      />

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter payments"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search payments by student, course or reference"
            placeholder="Student, course or reference"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-course"
          label="Course"
          value={filters.courseId}
          allLabel="All courses"
          options={courseOptions}
          onChange={(courseId) => update({ courseId })}
          className="col-span-2 sm:col-auto"
        />
        <FilterSelect
          id="filter-purpose"
          label="For"
          value={filters.purpose}
          allLabel="Courses and retakes"
          options={PAYMENT_FILTERS.purpose}
          onChange={(purpose) => update({ purpose })}
        />
        <FilterSelect
          id="filter-method"
          label="Method"
          value={filters.method}
          allLabel="All methods"
          options={PAYMENT_METHOD_OPTIONS}
          onChange={(method) => update({ method })}
        />
        <FilterSelect
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="Paid and voided"
          options={PAYMENT_FILTERS.status}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          id="sort"
          label="Sort by"
          value={sort}
          options={PAYMENT_FILTERS.sort}
          onChange={(next) => update({ sort: next === 'newest' ? null : next })}
        />
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
            Received from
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
            onClick={() =>
              update({
                q: null,
                purpose: null,
                status: null,
                method: null,
                courseId: null,
                from: null,
                to: null,
              })
            }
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
          <Totals params={params} />
          <PaymentList
            params={params}
            onPageChange={(page) => update({ page }, { resetPage: false })}
            emptyTitle={hasFilters ? 'No payments match these filters' : 'No payments recorded yet'}
            emptyDescription={
              hasFilters
                ? 'Try a different search or clear the filters.'
                : 'Record a payment when you enrol a student, or from an enrolment or an assessment’s Retakes tab.'
            }
          />
        </>
      )}
    </>
  )
}
