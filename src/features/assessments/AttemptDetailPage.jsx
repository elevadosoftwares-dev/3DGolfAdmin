import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  CircleDot,
  Eye,
  PenLine,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { AttemptOutcomeBadge, QuestionTypeBadge } from '@/components/assessmentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { SubmitButton } from '@/components/form'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { formatPercent, VISIBILITY } from '@/lib/assessments'
import { plural } from '@/lib/content'
import { personName } from '@/lib/enrolments'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { useAttempt, useAttemptMutations } from './hooks'

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Detail({ label, children }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}

/** The options of a choice question, with the student's choice and the correct ones. */
function OptionsResult({ question }) {
  const chosen = new Set(question.answer?.optionIds ?? [])
  return (
    <ul className="grid gap-1.5 text-sm" aria-label="Options">
      {question.options.map((o) => {
        const picked = chosen.has(o.id)
        return (
          <li
            key={o.id}
            className={cn(
              'flex items-start gap-2 rounded-md border px-2.5 py-1.5',
              picked && o.isCorrect && 'border-success/40 bg-success-soft',
              picked && !o.isCorrect && 'border-destructive/40 bg-destructive/10',
            )}
          >
            {picked ? (
              <CircleDot className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1 wrap-anywhere">{o.label}</span>
            <span className="flex shrink-0 gap-2 text-xs">
              {picked && <span className="font-medium">Chosen</span>}
              {o.isCorrect && <span className="font-medium text-success">Correct</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * @param {{ question: import('@/api/types').AttemptQuestion, index: number, mark?: { points: string, comment: string }, onMark?: (m: { points: string, comment: string }) => void, error?: string }} props
 */
function QuestionResult({ question: q, index, mark, onMark, error }) {
  const answered =
    q.type === 'text' ? Boolean(q.answer?.text?.trim()) : (q.answer?.optionIds?.length ?? 0) > 0
  const id = `mark-${q.id}`
  return (
    <li
      className={cn(
        'grid gap-3 rounded-lg border bg-card p-4',
        q.needsGrading && 'border-warning/60',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Q{index + 1}</span>
        <QuestionTypeBadge type={q.type} />
        {q.pointsAwarded === null ? (
          <span className="text-sm text-warning">Not marked · {plural(q.points, 'point')}</span>
        ) : (
          <span
            className={cn(
              'inline-flex items-center gap-1 text-sm',
              q.isCorrect
                ? 'text-success'
                : q.pointsAwarded > 0
                  ? 'text-warning'
                  : 'text-destructive',
            )}
          >
            {q.isCorrect ? (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            ) : (
              <XCircle className="size-4" aria-hidden="true" />
            )}
            {q.pointsAwarded} of {plural(q.points, 'point')}
          </span>
        )}
        {!answered && <span className="text-xs text-muted-foreground">Not answered</span>}
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere">{q.prompt}</p>

      {q.type === 'text' ? (
        <div className="rounded-md border bg-muted/40 p-3 text-sm">
          <p className="mb-1 text-xs text-muted-foreground">Student’s answer</p>
          <p className="whitespace-pre-wrap wrap-anywhere">
            {q.answer?.text?.trim() || '(no answer)'}
          </p>
        </div>
      ) : (
        <OptionsResult question={q} />
      )}
      {q.explanation && (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium">Explanation: </span>
          {q.explanation}
        </p>
      )}

      {mark && onMark ? (
        <div className="grid gap-3 rounded-md border border-dashed p-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-points`}>Points (0–{q.points})</Label>
            <Input
              id={`${id}-points`}
              inputMode="numeric"
              value={mark.points}
              onChange={(e) => onMark({ ...mark, points: e.target.value })}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            <div className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onMark({ ...mark, points: '0' })}
                aria-label={`Q${index + 1}: no points`}
              >
                <X aria-hidden="true" /> 0
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onMark({ ...mark, points: String(q.points) })}
                aria-label={`Q${index + 1}: full points`}
              >
                <Check aria-hidden="true" /> {q.points}
              </Button>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-comment`}>Comment for the student (optional)</Label>
            <Textarea
              id={`${id}-comment`}
              rows={3}
              maxLength={2000}
              value={mark.comment}
              onChange={(e) => onMark({ ...mark, comment: e.target.value })}
            />
          </div>
          {error && (
            <p id={`${id}-error`} className="text-sm font-medium text-destructive sm:col-span-2">
              {error}
            </p>
          )}
        </div>
      ) : (
        q.graderComment && (
          <p className="rounded-md bg-muted/40 p-3 text-sm">
            <span className="font-medium">
              Comment{q.gradedBy?.name && ` from ${q.gradedBy.name}`}:{' '}
            </span>
            <span className="whitespace-pre-wrap">{q.graderComment}</span>
          </p>
        )
      )}
    </li>
  )
}

const initialMarks = (attempt, all) =>
  Object.fromEntries(
    attempt.questions
      .filter((q) => all || q.type === 'text')
      .map((q) => [
        q.id,
        {
          points: q.pointsAwarded === null ? '' : String(q.pointsAwarded),
          comment: q.graderComment ?? '',
        },
      ]),
  )

/** @param {{ attempt: import('@/api/types').AttemptDetail }} props */
function AttemptBody({ attempt }) {
  const canGrade = usePermission(Permissions.ASSESSMENTS_GRADE)
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  const { grade, release } = useAttemptMutations(attempt.id)
  const pending = attempt.status === 'pending_review'
  const [remarking, setRemarking] = useState(false)
  const marking = canGrade && (pending || remarking)
  const [marks, setMarks] = useState(() => initialMarks(attempt, false))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const byId = new Map(attempt.questions.map((q) => [q.id, q]))

  const startRemark = () => {
    setMarks(initialMarks(attempt, true))
    setErrors({})
    setRemarking(true)
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    const found = {}
    const answers = []
    for (const [questionId, m] of Object.entries(marks)) {
      const q = byId.get(questionId)
      const text = m.points.trim()
      const unchanged =
        remarking && text === String(q.pointsAwarded ?? '') && m.comment === (q.graderComment ?? '')
      if (unchanged) continue
      const n = Number(text)
      if (!/^\d+$/.test(text) || n > q.points) {
        found[questionId] = `Enter 0 to ${q.points} points`
        continue
      }
      answers.push({ questionId, points: n, comment: m.comment.trim() || null })
    }
    setErrors(found)
    if (Object.keys(found).length) return
    if (remarking && answers.length === 0) {
      setRemarking(false)
      return
    }
    try {
      const saved = await grade.mutateAsync(answers)
      toast.success(
        `${pending ? 'Graded' : 'Re-marked'}: ${formatPercent(saved.scorePercent)}, ${saved.passed ? 'passed' : 'not passed'}`,
      )
      setRemarking(false)
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === ErrorCodes.GRADING_INCOMPLETE && apiError.data?.questionIds) {
        setErrors(
          Object.fromEntries(
            apiError.data.questionIds.map((id) => [id, 'Give points for this answer']),
          ),
        )
      } else toastApiError(error)
    }
  }

  const showRelease =
    canGrade &&
    attempt.status === 'graded' &&
    attempt.resultVisibility === 'none' &&
    !attempt.resultsReleasedAt
  const studentSees =
    attempt.status !== 'graded'
      ? 'Nothing yet: the result appears once grading is finished.'
      : attempt.resultVisibility === 'none' && !attempt.resultsReleasedAt
        ? 'Nothing yet: results are hidden until released.'
        : VISIBILITY[attempt.resultVisibility === 'none' ? 'score' : attempt.resultVisibility].hint

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-base">Attempt</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4">
            <Detail label="Score">
              {attempt.status === 'graded' ? (
                <>
                  <span className="text-lg font-semibold">
                    {formatPercent(attempt.scorePercent)}
                  </span>{' '}
                  <span className="text-sm text-muted-foreground">
                    {attempt.scorePoints} of {attempt.maxPoints} points · pass mark{' '}
                    {attempt.passingScore}%
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground">
                  Not final yet · pass mark {attempt.passingScore}%
                </span>
              )}
            </Detail>
            <Detail label="Attempt">
              {attempt.attemptNumber}
              {attempt.isRetake && ' (retake)'}
              {attempt.retakeGrantId && ' · with an override'}
              {attempt.retakeFeeStatus === 'waived' && ' · fee waived'}
              {attempt.retakeFeeStatus === 'paid' && ' · retake fee paid'}
            </Detail>
            <Detail label="Started">
              <FormattedDate value={attempt.startedAt} />
            </Detail>
            <Detail label="Submitted">
              <FormattedDate value={attempt.submittedAt} fallback="Not yet" />
              {attempt.timedOut && (
                <span className="block text-sm text-warning">
                  Time ran out; submitted automatically.
                </span>
              )}
              {attempt.deadlineAt && !attempt.submittedAt && (
                <span className="block text-sm text-muted-foreground">
                  Time limit ends <FormattedDate value={attempt.deadlineAt} />
                </span>
              )}
            </Detail>
            {attempt.gradedAt && (
              <Detail label="Graded">
                <FormattedDate value={attempt.gradedAt} />
                <span className="text-muted-foreground">
                  {' '}
                  by {attempt.gradedBy?.name ?? 'the system (automatic)'}
                </span>
              </Detail>
            )}
            <Detail label="The student sees">{studentSees}</Detail>
            {canReadEnrolments && (
              <Detail label="Enrolment">
                <Link
                  className="touch-target text-primary hover:underline"
                  to={`/enrolments/${attempt.enrolmentId}`}
                >
                  Progress and access
                </Link>
              </Detail>
            )}
          </dl>
          {showRelease && (
            <Button
              variant="outline"
              className="mt-4"
              disabled={release.isPending}
              onClick={async () => {
                try {
                  await release.mutateAsync()
                  toast.success('Result released to the student')
                } catch (error) {
                  toastApiError(error)
                }
              }}
            >
              <Eye aria-hidden="true" /> Release result
            </Button>
          )}
        </CardContent>
      </Card>

      <form onSubmit={onSubmit} noValidate className="grid h-fit gap-4">
        {pending && canGrade && (
          <Alert>
            <AlertDescription>
              Give points for each written answer. Choice questions are already marked. The score is
              final once you save.
            </AlertDescription>
          </Alert>
        )}
        {attempt.status === 'in_progress' && (
          <Alert>
            <AlertDescription>
              The student is still answering. Answers are shown as saved so far.
            </AlertDescription>
          </Alert>
        )}
        {canGrade && attempt.status === 'graded' && !remarking && (
          <Button type="button" variant="outline" className="w-fit" onClick={startRemark}>
            <PenLine aria-hidden="true" /> Re-mark
          </Button>
        )}
        <ol className="grid gap-3" aria-label="Questions and answers">
          {attempt.questions.map((q, i) => (
            <QuestionResult
              key={q.id}
              question={q}
              index={i}
              mark={marking ? marks[q.id] : undefined}
              onMark={marking ? (m) => setMarks({ ...marks, [q.id]: m }) : undefined}
              error={errors[q.id]}
            />
          ))}
        </ol>
        {marking && (
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t bg-background/95 py-3 backdrop-blur">
            {remarking && (
              <Button
                type="button"
                variant="outline"
                disabled={grade.isPending}
                onClick={() => setRemarking(false)}
              >
                Cancel
              </Button>
            )}
            <SubmitButton pending={grade.isPending}>
              {remarking ? 'Save new marks' : 'Save marks'}
            </SubmitButton>
          </div>
        )}
      </form>
    </div>
  )
}

/** `/attempts/:id`: one attempt with every answer, for review and manual grading. */
export function AttemptDetailPage() {
  const { id } = useParams()
  const { data: attempt, isPending, isError, error, refetch } = useAttempt(id)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading attempt">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }
  if (isError) {
    const code = toApiError(error).code
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load the attempt" />
  }

  return (
    <>
      <Link
        to="/attempts"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Attempts
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="wrap-anywhere">{personName(attempt.student)}</span>
            <AttemptOutcomeBadge attempt={attempt} />
          </span>
        }
        description={
          <span className="wrap-anywhere">
            <Link
              to={`/assessments/${attempt.assessment.id}?tab=attempts`}
              className="touch-target text-primary hover:underline"
            >
              {attempt.assessment.title}
            </Link>{' '}
            · {attempt.course.title ?? attempt.course.slug} · {attempt.student.email}
          </span>
        }
      />
      {/* Remount when the attempt changes (after grading) so the marks start from the saved state. */}
      <AttemptBody key={`${attempt.id}-${attempt.status}-${attempt.gradedAt}`} attempt={attempt} />
    </>
  )
}
