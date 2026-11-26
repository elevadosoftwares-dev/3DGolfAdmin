import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Can } from '@/auth/Can'
import { FilterSelect } from '@/components/FilterSelect'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { ASSESSMENT_STATUS_FILTERS } from '@/lib/assessments'
import { Permissions } from '@/lib/permissions'
import { AssessmentList } from './AssessmentList'
import { CreateAssessmentDialog } from './CreateAssessmentDialog'
import { useCourseOptions } from './hooks'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

/** `/assessments`: quizzes and exams of every course. */
export function AssessmentsPage() {
  const { get, getPage, update } = useUrlParams()
  const [createOpen, setCreateOpen] = useState(false)
  const courseOptions = useCourseOptions()
  const filters = {
    q: get('q'),
    courseId: get('courseId'),
    status: pick(get('status'), ASSESSMENT_STATUS_FILTERS),
  }
  const hasFilters = Boolean(filters.q || filters.courseId || filters.status)

  return (
    <>
      <PageHeader
        title="Assessments"
        description="Quizzes and exams: questions, pass marks, time limits and retake rules."
        actions={
          <Can permission={Permissions.ASSESSMENTS_MANAGE}>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" /> New assessment
            </Button>
          </Can>
        }
      />
      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter assessments"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search assessments"
            placeholder="Assessment or course"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="assessment-course-filter"
          label="Course"
          value={filters.courseId}
          allLabel="All courses"
          options={courseOptions}
          onChange={(courseId) => update({ courseId })}
        />
        <FilterSelect
          id="assessment-status-filter"
          label="Status"
          value={filters.status}
          allLabel="All statuses"
          options={ASSESSMENT_STATUS_FILTERS}
          onChange={(status) => update({ status })}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, courseId: null, status: null })}
          >
            Clear filters
          </Button>
        )}
      </div>
      <AssessmentList
        params={compact({ ...filters, page: getPage(), pageSize: 20 })}
        onPageChange={(page) => update({ page }, { resetPage: false })}
        emptyTitle={hasFilters ? 'No assessments match these filters' : 'No assessments yet'}
        emptyDescription={
          hasFilters
            ? 'Try a different search or clear the filters.'
            : 'Create an assessment for a course and add questions from your question banks.'
        }
      />
      <CreateAssessmentDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
