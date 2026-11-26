import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Can } from '@/auth/Can'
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
import { plural } from '@/lib/content'
import { Permissions } from '@/lib/permissions'
import { BankDialog } from './BankDialog'
import { useBanks, useCourseOptions } from './hooks'

const linkClass =
  'touch-target block truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:underline'

/** `/question-banks`: reusable question sets. */
export function QuestionBanksPage() {
  const { get, getPage, update } = useUrlParams()
  const [createOpen, setCreateOpen] = useState(false)
  const courseOptions = useCourseOptions()
  const filters = { q: get('q'), courseId: get('courseId') }
  const hasFilters = Boolean(filters.q || filters.courseId)
  const params = compact({ ...filters, page: getPage(), pageSize: 20 })
  const { data, isPending, isError, error, refetch, isFetching } = useBanks(params)

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load question banks" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No question banks match' : 'No question banks yet'}
      description={
        hasFilters
          ? 'Try a different search or clear the filters.'
          : 'Create a bank, add questions, then use them in assessments.'
      }
    />
  ) : null

  return (
    <>
      <PageHeader
        title="Question banks"
        description="Reusable questions for quizzes and exams."
        actions={
          <Can permission={Permissions.ASSESSMENTS_MANAGE}>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" /> New bank
            </Button>
          </Can>
        }
      />
      <div
        className="mb-4 grid grid-cols-1 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter question banks"
      >
        <div className="grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search question banks"
            placeholder="Title or description"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="bank-course-filter"
          label="Course"
          value={filters.courseId}
          allLabel="All courses"
          options={courseOptions}
          onChange={(courseId) => update({ courseId })}
        />
        {hasFilters && (
          <Button variant="ghost" onClick={() => update({ q: null, courseId: null })}>
            Clear filters
          </Button>
        )}
      </div>

      <MobileList label="Question banks" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((b) => (
          <MobileListItem key={b.id} to={`/question-banks/${b.id}`}>
            <span className="font-medium wrap-anywhere">{b.title}</span>
            {b.course && (
              <span className="text-sm text-muted-foreground wrap-anywhere">
                {b.course.title ?? b.course.slug}
              </span>
            )}
            <span className="text-sm">{plural(b.questionCount, 'question')}</span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bank</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Questions</TableHead>
              <TableHead className="hidden lg:table-cell">Last changed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={4} />
            ) : state ? (
              <TableMessageRow columns={4}>{state}</TableMessageRow>
            ) : (
              data.data.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="max-w-72">
                    <Link to={`/question-banks/${b.id}`} className={linkClass}>
                      {b.title}
                    </Link>
                    {b.description && (
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={b.description}
                      >
                        {b.description}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-56 truncate">
                    {b.course ? (b.course.title ?? b.course.slug) : '–'}
                  </TableCell>
                  <TableCell>{b.questionCount}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <FormattedDate value={b.updatedAt} />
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
        itemLabel="banks"
      />
      <BankDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
