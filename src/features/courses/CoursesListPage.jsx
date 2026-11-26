import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Can } from '@/auth/Can'
import { CourseStatusBadge, PublishStateBadge } from '@/components/contentBadges'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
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
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { contentCount, formatMoney } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { Permissions } from '@/lib/permissions'
import { CreateCourseDialog } from './CreateCourseDialog'
import { useCourses } from './hooks'

const STATUS_FILTERS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]
const SORTS = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'newest', label: 'Newest first' },
  { value: 'title', label: 'Title' },
]
const COLUMNS = 6
const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

/** @param {{ course: import('@/api/types').CourseListItem }} props */
function LiveLanguages({ course }) {
  if (course.liveVersions.length === 0) {
    return <span className="text-sm text-muted-foreground">Not published</span>
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {course.liveVersions.map((v) => (
        <PublishStateBadge
          key={v.languageCode}
          published
          changed={v.hasUnpublishedChanges}
          label={`${v.languageCode.toUpperCase()} v${v.versionNumber}`}
        />
      ))}
    </span>
  )
}

/** @param {{ prices: import('@/api/types').Price[] }} props */
function Prices({ prices }) {
  if (prices.length === 0) return <span className="text-muted-foreground">No price</span>
  return prices.map((p) => formatMoney(p.amountMinor, p.currency)).join(' · ')
}

/** `/courses`: every course with its status and live languages. */
export function CoursesListPage() {
  const { get, getPage, update } = useUrlParams()
  const [createOpen, setCreateOpen] = useState(false)

  const filters = {
    q: get('q'),
    status: pick(get('status'), STATUS_FILTERS),
    sort: pick(get('sort'), SORTS) || 'updated',
  }
  const params = compact({ ...filters, page: getPage(), pageSize: 20 })
  const { data, isPending, isError, error, refetch, isFetching } = useCourses(params)
  const hasFilters = Boolean(filters.q || filters.status)

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load courses" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No courses match these filters' : 'No courses yet'}
      description={
        hasFilters ? 'Try a different search or clear the filters.' : 'Create the first course.'
      }
    />
  ) : null

  const title = (course) => course.title ?? <span className="italic">Untitled ({course.slug})</span>

  return (
    <>
      <PageHeader
        title="Courses"
        description="Course content, translations, prices and publishing."
        actions={
          <Can permission={Permissions.COURSES_MANAGE}>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" /> New course
            </Button>
          </Can>
        }
      />

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter courses"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search courses by title or URL name"
            placeholder="Title or URL name"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="All statuses"
          options={STATUS_FILTERS}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          id="sort"
          label="Sort by"
          className="col-span-2 sm:col-auto"
          value={filters.sort}
          options={SORTS}
          onChange={(sort) => update({ sort: sort === 'updated' ? null : sort })}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, status: null })}
          >
            Clear filters
          </Button>
        )}
      </div>

      <MobileList label="Courses" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((course) => (
          <MobileListItem key={course.id} to={`/courses/${course.id}`}>
            <span className="font-medium wrap-anywhere">{title(course)}</span>
            <span className="flex flex-wrap items-center gap-2">
              <CourseStatusBadge status={course.status} />
              <span className="text-xs text-muted-foreground">
                {contentCount(course.moduleCount, course.lessonCount)}
              </span>
            </span>
            <LiveLanguages course={course} />
            <span className="text-xs text-muted-foreground">
              <Prices prices={course.prices} />
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Course</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Live languages</TableHead>
              <TableHead className="hidden lg:table-cell">Content</TableHead>
              <TableHead className="hidden xl:table-cell">Price</TableHead>
              <TableHead className="hidden xl:table-cell">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={COLUMNS} />
            ) : state ? (
              <TableMessageRow columns={COLUMNS}>{state}</TableMessageRow>
            ) : (
              data.data.map((course) => (
                <TableRow key={course.id}>
                  <TableCell className="max-w-72">
                    <Link
                      to={`/courses/${course.id}`}
                      className="touch-target block truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
                    >
                      {title(course)}
                    </Link>
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {course.slug}
                    </span>
                  </TableCell>
                  <TableCell>
                    <CourseStatusBadge status={course.status} />
                  </TableCell>
                  <TableCell>
                    <LiveLanguages course={course} />
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    {contentCount(course.moduleCount, course.lessonCount)}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <Prices prices={course.prices} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <FormattedDate value={course.updatedAt} options={DATE_ONLY} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        pagination={data?.pagination}
        onPageChange={(next) => update({ page: next }, { resetPage: false })}
        itemLabel="courses"
      />

      <CreateCourseDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
