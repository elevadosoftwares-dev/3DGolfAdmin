import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { exportEnrolments } from '@/api/endpoints/enrolments'
import { Can } from '@/auth/Can'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { FilterSelect } from '@/components/FilterSelect'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { ENROLMENT_FILTERS, ENROLMENT_SORTS } from '@/lib/enrolments'
import { ENROLMENT_PAYMENT_FILTERS } from '@/lib/payments'
import { Permissions } from '@/lib/permissions'
import { useCourses } from '@/features/courses/hooks'
import { EnrolDialog } from './EnrolDialog'
import { EnrolmentList } from './EnrolmentList'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

/** `/enrolments`: every student's course access, with filters and CSV export. */
export function EnrolmentsPage() {
  const { get, getPage, update } = useUrlParams()
  const [enrolOpen, setEnrolOpen] = useState(false)
  const { data: courseData } = useCourses({ sort: 'title', pageSize: 100 })
  const courseOptions = (courseData?.data ?? [])
    .filter((c) => c.status !== 'draft')
    .map((c) => ({ value: c.id, label: c.title ?? c.slug }))

  const filters = {
    q: get('q'),
    courseId: get('courseId'),
    status: pick(get('status'), ENROLMENT_FILTERS),
    payment: pick(get('payment'), ENROLMENT_PAYMENT_FILTERS),
    sort: pick(get('sort'), ENROLMENT_SORTS) || 'newest',
  }
  const hasFilters = Boolean(filters.q || filters.courseId || filters.status || filters.payment)
  const params = compact({ ...filters, page: getPage(), pageSize: 20 })

  return (
    <>
      <PageHeader
        title="Enrolments"
        description="Which students can access which courses, and how far they have got."
        actions={
          <>
            <ExportCsvButton
              exportFn={exportEnrolments}
              params={compact(filters)}
              fallbackName="enrolments.csv"
            />
            <Can permission={Permissions.ENROLMENTS_MANAGE}>
              <Button onClick={() => setEnrolOpen(true)}>
                <UserPlus aria-hidden="true" /> Enrol student
              </Button>
            </Can>
          </>
        }
      />

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter enrolments"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search enrolments by student or course"
            placeholder="Student or course"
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
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="All statuses"
          options={ENROLMENT_FILTERS}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          id="filter-payment"
          label="Payment"
          value={filters.payment}
          allLabel="Any payment"
          options={ENROLMENT_PAYMENT_FILTERS}
          onChange={(payment) => update({ payment })}
        />
        <FilterSelect
          id="sort"
          label="Sort by"
          value={filters.sort}
          options={ENROLMENT_SORTS}
          onChange={(sort) => update({ sort: sort === 'newest' ? null : sort })}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, courseId: null, status: null, payment: null })}
          >
            Clear filters
          </Button>
        )}
      </div>

      <EnrolmentList
        params={params}
        onPageChange={(page) => update({ page }, { resetPage: false })}
        emptyTitle={hasFilters ? 'No enrolments match these filters' : 'No enrolments yet'}
        emptyDescription={
          hasFilters
            ? 'Try a different search or clear the filters.'
            : 'Enrol a student in a published course to give them access.'
        }
      />

      <EnrolDialog open={enrolOpen} onOpenChange={setEnrolOpen} />
    </>
  )
}
