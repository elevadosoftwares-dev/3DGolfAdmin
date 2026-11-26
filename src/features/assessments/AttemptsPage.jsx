import { FilterSelect } from '@/components/FilterSelect'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { ATTEMPT_FILTERS, ATTEMPT_SORTS } from '@/lib/assessments'
import { AttemptList } from './AttemptList'
import { useCourseOptions } from './hooks'

const ALL = 'all'
const STATUS_OPTIONS = [...ATTEMPT_FILTERS, { value: ALL, label: 'All attempts' }]
const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

/**
 * `/attempts`: every attempt, opening on the "Needs grading" queue (oldest first, so the
 * longest wait is marked first).
 */
export function AttemptsPage() {
  const { get, getPage, update } = useUrlParams()
  const courseOptions = useCourseOptions()
  const status = pick(get('status'), STATUS_OPTIONS) || 'pending_review'
  const sort =
    pick(get('sort'), ATTEMPT_SORTS) || (status === 'pending_review' ? 'oldest' : 'newest')
  const filters = { q: get('q'), courseId: get('courseId'), assessmentId: get('assessmentId') }
  const hasFilters = Boolean(filters.q || filters.courseId || filters.assessmentId)
  const params = compact({
    ...filters,
    status: status === ALL ? '' : status,
    sort,
    page: getPage(),
    pageSize: 20,
  })

  return (
    <>
      <PageHeader
        title="Attempts and grading"
        description="Mark written answers and review every attempt. Retakes are separate attempts; nothing is deleted."
      />
      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter attempts"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search attempts by student or assessment"
            placeholder="Student or assessment"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="attempt-status"
          label="Show"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(v) => update({ status: v === 'pending_review' ? null : v, sort: null })}
        />
        <FilterSelect
          id="attempt-course"
          label="Course"
          value={filters.courseId}
          allLabel="All courses"
          options={courseOptions}
          onChange={(courseId) => update({ courseId })}
        />
        <FilterSelect
          id="attempt-sort"
          label="Sort by"
          value={sort}
          options={ATTEMPT_SORTS}
          onChange={(v) => update({ sort: v })}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, courseId: null, assessmentId: null })}
          >
            Clear filters
          </Button>
        )}
      </div>
      <AttemptList
        params={params}
        onPageChange={(page) => update({ page }, { resetPage: false })}
        emptyTitle={status === 'pending_review' ? 'Nothing to grade' : 'No attempts match'}
        emptyDescription={
          status === 'pending_review'
            ? 'Attempts with written answers appear here when students submit them.'
            : 'Try a different filter.'
        }
      />
    </>
  )
}
