import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Archive,
  ArrowLeft,
  Eye,
  Languages,
  MoreHorizontal,
  RotateCcw,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CourseStatusBadge } from '@/components/contentBadges'
import { FilterSelect } from '@/components/FilterSelect'
import { PageHeader } from '@/components/PageHeader'
import { TranslateDialog } from '@/components/TranslateDialog'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ATTEMPT_FILTERS, formatPercent } from '@/lib/assessments'
import { plural } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { AssessmentQuestionsTab } from './AssessmentQuestionsTab'
import { AssessmentSettingsTab } from './AssessmentSettingsTab'
import { AttemptList } from './AttemptList'
import { RetakesTab } from './RetakesTab'
import { useAssessment, useAssessmentMutations } from './hooks'

/** @param {{ assessment: import('@/api/types').AssessmentDetail }} props */
function AttemptsTab({ assessment }) {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  return (
    <section className="grid gap-4" aria-label="Attempts">
      <div className="flex flex-wrap items-end gap-3">
        <FilterSelect
          id="assessment-attempt-status"
          label="Result"
          value={status}
          allLabel="All attempts"
          options={ATTEMPT_FILTERS}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
        />
      </div>
      <AttemptList
        params={{ assessmentId: assessment.id, status: status || undefined, page, pageSize: 20 }}
        onPageChange={setPage}
        showAssessment={false}
        emptyTitle={status ? 'No attempts match' : 'No attempts yet'}
        emptyDescription={
          status ? undefined : 'Attempts appear here once students start the assessment.'
        }
      />
    </section>
  )
}

const TABS = [
  { value: 'settings', label: 'Settings', Component: AssessmentSettingsTab },
  { value: 'questions', label: 'Questions', Component: AssessmentQuestionsTab },
  { value: 'attempts', label: 'Attempts', Component: AttemptsTab },
  { value: 'retakes', label: 'Retakes', Component: RetakesTab },
]

/** @param {{ assessment: import('@/api/types').AssessmentDetail }} props */
function Actions({ assessment }) {
  const navigate = useNavigate()
  const canManage = usePermission(Permissions.ASSESSMENTS_MANAGE)
  const canGrade = usePermission(Permissions.ASSESSMENTS_GRADE)
  const m = useAssessmentMutations(assessment.id)
  const [dialog, setDialog] = useState(
    /** @type {null | 'archive' | 'delete' | 'unpublish' | 'release' | 'translate'} */ (null),
  )
  const { status } = assessment

  const run = async (action, message) => {
    try {
      await m.action.mutateAsync(action)
      toast.success(message)
    } catch (error) {
      toastApiError(error)
      throw error
    }
  }
  const showRelease = canGrade && assessment.resultVisibility === 'none'
  if (!canManage && !showRelease) return null

  return (
    <>
      {canManage && status === 'draft' && (
        <Button
          onClick={() =>
            run('publish', 'Assessment published. Enrolled students can now take it.').catch(
              () => {},
            )
          }
          disabled={m.action.isPending}
        >
          <Send aria-hidden="true" /> Publish
        </Button>
      )}
      {canManage && (
        <Button variant="outline" onClick={() => setDialog('translate')}>
          <Languages aria-hidden="true" /> Translate
        </Button>
      )}
      {showRelease && (
        <Button variant="outline" onClick={() => setDialog('release')}>
          <Eye aria-hidden="true" /> Release results
        </Button>
      )}
      {canManage && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              <MoreHorizontal aria-hidden="true" /> More
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {status === 'published' && (
              <DropdownMenuItem onSelect={() => setDialog('unpublish')}>
                <Undo2 aria-hidden="true" /> Unpublish
              </DropdownMenuItem>
            )}
            {status === 'archived' ? (
              <DropdownMenuItem
                onSelect={() => run('unpublish', 'Restored as a draft').catch(() => {})}
              >
                <RotateCcw aria-hidden="true" /> Restore as draft
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setDialog('archive')}>
                <Archive aria-hidden="true" /> Archive
              </DropdownMenuItem>
            )}
            {assessment.stats.attempts === 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog('delete')}>
                  <Trash2 aria-hidden="true" /> Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <TranslateDialog
        open={dialog === 'translate'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Translate assessment"
        description="The title and instructions students see in their language. Translate the questions in their question banks."
        fields={[
          {
            name: 'title',
            label: 'Title',
            original: assessment.title,
            maxLength: 200,
            required: true,
          },
          {
            name: 'instructions',
            label: 'Instructions',
            original: assessment.instructions,
            multiline: true,
            maxLength: 20000,
          },
        ]}
        translations={assessment.translations}
        pending={m.translate.isPending}
        onSave={(lang, body) => m.translate.mutateAsync({ lang, body })}
      />
      <ConfirmDialog
        open={dialog === 'unpublish'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Unpublish this assessment?"
        description="Students can no longer start it. Attempts already open can still be submitted, and results stay visible."
        confirmLabel="Unpublish"
        pending={m.action.isPending}
        onConfirm={() => run('unpublish', 'Assessment unpublished')}
      />
      <ConfirmDialog
        open={dialog === 'archive'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Archive this assessment?"
        description="It closes to students and becomes read-only. Every attempt and result is kept."
        confirmLabel="Archive"
        pending={m.action.isPending}
        onConfirm={() => run('archive', 'Assessment archived')}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Delete this assessment?"
        description="Nobody has attempted it, so nothing else is lost. The questions stay in their banks."
        confirmLabel="Delete assessment"
        destructive
        pending={m.remove.isPending}
        onConfirm={async () => {
          try {
            await m.remove.mutateAsync()
            toast.success('Assessment deleted')
            navigate('/assessments', { replace: true })
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
      <ConfirmDialog
        open={dialog === 'release'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Release results?"
        description="Students see the score of every graded attempt so far. Attempts graded later need releasing again (here or on the attempt)."
        confirmLabel="Release results"
        pending={m.releaseResults.isPending}
        onConfirm={async () => {
          try {
            const { released } = await m.releaseResults.mutateAsync()
            toast.success(
              released ? `${plural(released, 'result')} released` : 'No new results to release',
            )
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
    </>
  )
}

/** `/assessments/:id`: settings, questions, attempts and retake overrides of one assessment. */
export function AssessmentEditorPage() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  const { data: assessment, isPending, isError, error, refetch } = useAssessment(id)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading assessment">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (isError) {
    const code = toApiError(error).code
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return (
      <ErrorState error={error} onRetry={() => refetch()} title="Could not load the assessment" />
    )
  }

  const requested = searchParams.get('tab')
  const tab = TABS.some((t) => t.value === requested) ? requested : 'settings'
  const setTab = (value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === 'settings') next.delete('tab')
        else next.set('tab', value)
        return next
      },
      { replace: true },
    )
  const { course, stats } = assessment
  const courseTitle = course.title ?? course.slug

  return (
    <>
      <Link
        to="/assessments"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Assessments
      </Link>
      <PageHeader
        title={assessment.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CourseStatusBadge status={assessment.status} />
            {canReadCourses ? (
              <Link
                to={`/courses/${course.id}?tab=assessments`}
                className="touch-target text-primary hover:underline"
              >
                {courseTitle}
              </Link>
            ) : (
              <span>{courseTitle}</span>
            )}
            <span className="text-sm">
              {assessment.module?.title ? `· after ${assessment.module.title}` : '· end of course'}
            </span>
          </span>
        }
        actions={<Actions assessment={assessment} />}
      />

      {assessment.status === 'archived' && (
        <Alert className="mb-4">
          <AlertDescription>
            Archived: students can’t start it, and it can’t be changed. Results are kept.
          </AlertDescription>
        </Alert>
      )}
      {assessment.status === 'draft' && assessment.questionCount === 0 && (
        <Alert className="mb-4">
          <AlertDescription>
            Add at least one question, then publish to open it to students.
          </AlertDescription>
        </Alert>
      )}

      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Attempts', `${stats.attempts}`, `${plural(stats.students, 'student')}`],
          [
            'Passed',
            stats.passRate === null ? '–' : `${stats.passRate}%`,
            `${stats.passed} of ${stats.graded} graded`,
          ],
          [
            'Average score',
            formatPercent(stats.averagePercent),
            `pass mark ${assessment.passingScore}%`,
          ],
          ['To grade', `${stats.pendingReview}`, 'written answers'],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-lg border bg-card p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
            <dd className="text-xs text-muted-foreground">{hint}</dd>
          </div>
        ))}
      </dl>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4 grid w-full grid-cols-2 gap-1 group-data-[orientation=horizontal]/tabs:h-auto sm:inline-flex sm:w-fit sm:gap-0">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-8">
              {t.label}
              {t.value === 'attempts' && stats.pendingReview > 0 && (
                <span className="ml-1 rounded-full bg-warning-soft px-1.5 text-xs text-warning">
                  {stats.pendingReview}
                  <span className="sr-only"> to grade</span>
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map(({ value, Component }) => (
          <TabsContent key={value} value={value}>
            <Component assessment={assessment} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}
