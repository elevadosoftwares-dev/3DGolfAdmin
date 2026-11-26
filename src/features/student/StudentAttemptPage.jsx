import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertCircle, CheckCircle2, Clock, Hourglass, Loader2, XCircle } from 'lucide-react'
import { toApiError } from '@/api/errors'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { STUDENT_KEY, useRefreshStudent, useStudentAttempt } from './hooks'
import { formatClock, isAnswered, scoreText, timeLeftText } from './learn'
import { Markdown } from './Markdown'
import { studentRequest } from './session'
import { BackLink, StudentShell } from './StudentShell'

/** The attempt was closed meanwhile (time ran out, or submitted in another tab). */
const CLOSED = ['ATTEMPT_TIME_UP', 'ATTEMPT_SUBMITTED']

/**
 * Seconds left, counting down from the server's `remainingSeconds` at the time it was read.
 * @param {number | null | undefined} remaining
 * @param {number} readAt Date.now() when the attempt was fetched
 */
function useCountdown(remaining, readAt) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (remaining == null) return undefined
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [remaining])
  if (remaining == null) return null
  return Math.max(0, remaining - Math.floor((now - readAt) / 1000))
}

const optionClass =
  'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors hover:bg-accent/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50'

/** Saving state of one answer, shown under the question. */
function SaveNote({ state }) {
  if (!state) return null
  if (state.status === 'saving')
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="size-3 animate-spin" aria-hidden="true" /> Saving…
      </span>
    )
  if (state.status === 'error')
    return (
      <span className="inline-flex items-center gap-1 text-xs text-destructive" role="alert">
        <AlertCircle className="size-3" aria-hidden="true" /> Not saved: {state.message}
      </span>
    )
  return <span className="text-xs text-success">Saved</span>
}

/**
 * One question while the attempt is open.
 * @param {object} props
 * @param {object} props.question
 * @param {number} props.index
 * @param {number} props.total
 * @param {{ optionIds: string[], text: string }} props.answer
 * @param {(answer: { optionIds?: string[], text?: string }, options?: { debounce?: boolean }) => void} props.onAnswer
 * @param {object} [props.saveState]
 * @param {boolean} props.disabled
 */
function QuestionInput({ question: q, index, total, answer, onAnswer, saveState, disabled }) {
  const legendId = `q-${q.id}`
  const name = `answer-${q.id}`
  return (
    <fieldset
      className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5"
      aria-labelledby={legendId}
      disabled={disabled}
    >
      <div id={legendId} className="grid gap-2">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Question {index + 1} of {total} · {q.points} point{q.points === 1 ? '' : 's'}
          {q.type === 'multiple' && ' · choose all that apply'}
        </span>
        <Markdown className="font-medium">{q.prompt}</Markdown>
      </div>
      {q.type === 'text' ? (
        <Textarea
          rows={5}
          maxLength={10000}
          aria-labelledby={legendId}
          value={answer.text}
          onChange={(e) => onAnswer({ text: e.target.value }, { debounce: true })}
          onBlur={(e) => onAnswer({ text: e.target.value })}
          placeholder="Type your answer"
        />
      ) : q.type === 'multiple' ? (
        <div className="grid gap-2">
          {q.options.map((o) => {
            const checked = answer.optionIds.includes(o.id)
            return (
              <label key={o.id} className={optionClass}>
                <Checkbox
                  checked={checked}
                  className="mt-0.5 size-5"
                  onCheckedChange={(c) =>
                    onAnswer({
                      optionIds:
                        c === true
                          ? [...answer.optionIds, o.id]
                          : answer.optionIds.filter((id) => id !== o.id),
                    })
                  }
                />
                <span className="min-w-0 wrap-anywhere">{o.label}</span>
              </label>
            )
          })}
        </div>
      ) : (
        <div className="grid gap-2" role="radiogroup" aria-labelledby={legendId}>
          {q.options.map((o) => (
            <label key={o.id} className={optionClass}>
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={answer.optionIds[0] === o.id}
                onChange={() => onAnswer({ optionIds: [o.id] })}
                className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
              />
              <span className="min-w-0 wrap-anywhere">{o.label}</span>
            </label>
          ))}
        </div>
      )}
      <SaveNote state={saveState} />
    </fieldset>
  )
}

/** Answering an open attempt: autosave, timer and submit. */
function TakingView({ attempt, readAt, backTo }) {
  const queryClient = useQueryClient()
  const refreshStudent = useRefreshStudent()
  const [answers, setAnswers] = useState(() =>
    Object.fromEntries(
      attempt.questions.map((q) => [
        q.id,
        { optionIds: q.answer?.optionIds ?? [], text: q.answer?.text ?? '' },
      ]),
    ),
  )
  const [saveStates, setSaveStates] = useState(/** @type {Record<string, object>} */ ({}))
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const chains = useRef(/** @type {Record<string, Promise<unknown>>} */ ({}))
  const timers = useRef(/** @type {Record<string, ReturnType<typeof setTimeout>>} */ ({}))
  const pending = useRef(/** @type {Record<string, object>} */ ({}))
  const remaining = useCountdown(attempt.remainingSeconds, readAt)
  const closed = useRef(false)

  const reload = () =>
    queryClient.invalidateQueries({ queryKey: [...STUDENT_KEY, 'attempt', attempt.id] })

  /** Sends one question's answer after any earlier save of the same question. */
  const send = (questionId, body) => {
    setSaveStates((s) => ({ ...s, [questionId]: { status: 'saving' } }))
    const run = () =>
      studentRequest('put', `/api/app/attempts/${attempt.id}/answers/${questionId}`, body).then(
        () => setSaveStates((s) => ({ ...s, [questionId]: { status: 'saved' } })),
        (error) => {
          const apiError = toApiError(error)
          if (CLOSED.includes(apiError.code)) {
            closed.current = true
            toast.info(apiError.message)
            reload()
            refreshStudent()
            return
          }
          setSaveStates((s) => ({
            ...s,
            [questionId]: { status: 'error', message: apiError.message },
          }))
        },
      )
    chains.current[questionId] = (chains.current[questionId] ?? Promise.resolve()).then(run)
    return chains.current[questionId]
  }

  const flush = (questionId) => {
    clearTimeout(timers.current[questionId])
    const body = pending.current[questionId]
    delete pending.current[questionId]
    return body ? send(questionId, body) : chains.current[questionId]
  }

  const onAnswer = (question, change, { debounce = false } = {}) => {
    const next = { ...answers[question.id], ...change }
    setAnswers((a) => ({ ...a, [question.id]: next }))
    const body = question.type === 'text' ? { text: next.text } : { optionIds: next.optionIds }
    if (debounce) {
      pending.current[question.id] = body
      clearTimeout(timers.current[question.id])
      timers.current[question.id] = setTimeout(() => flush(question.id), 1000)
    } else {
      pending.current[question.id] = body
      flush(question.id)
    }
  }

  const answered = attempt.questions.filter((q) => isAnswered(answers[q.id])).length
  const unanswered = attempt.questions.length - answered

  const submit = async () => {
    if (closed.current) return
    setSubmitting(true)
    try {
      await Promise.all(attempt.questions.map((q) => flush(q.id)))
      const result = await studentRequest('post', `/api/app/attempts/${attempt.id}/submit`)
      closed.current = true
      queryClient.setQueryData([...STUDENT_KEY, 'attempt', attempt.id], result)
      refreshStudent()
      window.scrollTo({ top: 0 })
    } catch (error) {
      const apiError = toApiError(error)
      if (CLOSED.includes(apiError.code)) {
        reload()
        refreshStudent()
        return
      }
      toast.error(apiError.message)
      throw error
    } finally {
      setSubmitting(false)
    }
  }

  // When the clock runs out, send what is pending and submit (the server allows a short grace).
  const timeUp = remaining === 0
  const submitRef = useRef(submit)
  useEffect(() => {
    submitRef.current = submit
  })
  useEffect(() => {
    if (!timeUp || closed.current) return
    toast.info('Time is up. Submitting your answers…')
    submitRef.current().catch(() => {})
  }, [timeUp])

  const low = remaining !== null && remaining <= 60

  return (
    <>
      <BackLink to={backTo}>Leave (answers are saved)</BackLink>
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur">
        <div className="grid">
          <h1 className="text-lg font-semibold">Attempt {attempt.attemptNumber}</h1>
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {answered} of {attempt.questions.length} answered
          </span>
        </div>
        {remaining !== null && (
          <div
            className={cn(
              'flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-lg tabular-nums',
              low && 'border-destructive text-destructive',
            )}
            role="timer"
            aria-label={timeLeftText(remaining)}
          >
            <Clock className="size-4" aria-hidden="true" />
            {formatClock(remaining)}
          </div>
        )}
      </div>
      {low && remaining > 0 && (
        <p className="text-sm font-medium text-destructive" role="alert">
          Less than a minute left. Answers you’ve made are saved and will be submitted.
        </p>
      )}

      {attempt.questions.map((q, i) => (
        <QuestionInput
          key={q.id}
          question={q}
          index={i}
          total={attempt.questions.length}
          answer={answers[q.id]}
          onAnswer={(change, options) => onAnswer(q, change, options)}
          saveState={saveStates[q.id]}
          disabled={submitting || remaining === 0}
        />
      ))}

      <div className="grid gap-2 border-t pt-4">
        <Button
          size="lg"
          className="w-full sm:w-fit"
          disabled={submitting || remaining === 0}
          onClick={() => setConfirming(true)}
        >
          {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          Submit answers
        </Button>
        <p className="text-sm text-muted-foreground">
          Your answers are saved as you go. You can leave and come back
          {remaining !== null ? ' while there is time left' : ''}.
        </p>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Submit your answers?"
        description={
          <>
            <span>
              You’ve answered {answered} of {attempt.questions.length} question
              {attempt.questions.length === 1 ? '' : 's'}.
            </span>
            {unanswered > 0 && (
              <span className="font-medium text-warning">
                {unanswered} question{unanswered === 1 ? ' is' : 's are'} unanswered and will score
                0.
              </span>
            )}
            <span>You can’t change your answers after submitting.</span>
          </>
        }
        confirmLabel="Submit"
        pending={submitting}
        onConfirm={submit}
      />
    </>
  )
}

/** One question of a marked attempt, with as much feedback as the assessment allows. */
function QuestionResult({ question: q, index }) {
  const chosen = new Set(q.answer?.optionIds ?? [])
  const correct = q.correctOptionIds ? new Set(q.correctOptionIds) : null
  const full = q.pointsAwarded >= q.points
  return (
    <li className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Question {index + 1}
        </span>
        <Badge
          variant="outline"
          className={cn(
            'border-transparent',
            q.isCorrect || full
              ? 'bg-success-soft text-success'
              : q.pointsAwarded > 0
                ? 'bg-warning-soft text-warning'
                : 'bg-destructive/10 text-destructive',
          )}
        >
          {q.pointsAwarded} of {q.points} point{q.points === 1 ? '' : 's'}
        </Badge>
      </div>
      <Markdown className="font-medium">{q.prompt}</Markdown>
      {q.type === 'text' ? (
        <div className="grid gap-1">
          <span className="text-xs text-muted-foreground">Your answer</span>
          <p className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap wrap-anywhere">
            {q.answer?.text || 'No answer'}
          </p>
        </div>
      ) : (
        <ul className="grid gap-2">
          {q.options.map((o) => {
            const picked = chosen.has(o.id)
            const isRight = correct?.has(o.id)
            return (
              <li
                key={o.id}
                className={cn(
                  'flex items-start gap-2 rounded-lg border px-3 py-2 text-sm',
                  picked && 'border-primary bg-primary/5',
                  isRight && 'border-success',
                  // A wrong pick, when the correct answers are shown.
                  picked && correct && !isRight && 'border-destructive bg-destructive/5',
                )}
              >
                <span className="min-w-0 flex-1 wrap-anywhere">{o.label}</span>
                <span className="flex shrink-0 flex-wrap justify-end gap-1 text-xs">
                  {picked && (
                    <span className={cn('font-medium', correct && !isRight && 'text-destructive')}>
                      Your answer
                    </span>
                  )}
                  {isRight && <span className="font-medium text-success">Correct answer</span>}
                </span>
              </li>
            )
          })}
          {chosen.size === 0 && <li className="text-sm text-muted-foreground">Not answered</li>}
        </ul>
      )}
      {q.explanation && (
        <div className="grid gap-1 rounded-lg bg-muted/50 p-3 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Explanation</span>
          <Markdown>{q.explanation}</Markdown>
        </div>
      )}
      {q.graderComment && (
        <div className="grid gap-1 rounded-lg bg-muted/50 p-3 text-sm">
          <span className="text-xs font-medium text-muted-foreground">Marker’s comment</span>
          <p className="whitespace-pre-wrap wrap-anywhere">{q.graderComment}</p>
        </div>
      )}
    </li>
  )
}

/** A submitted attempt: result, or why it isn't shown yet. */
function ResultView({ attempt, backTo, assessmentPath }) {
  const r = attempt.result
  return (
    <>
      <BackLink to={assessmentPath ?? backTo}>
        {assessmentPath ? 'Assessment' : 'My courses'}
      </BackLink>
      <section
        className="grid justify-items-center gap-3 rounded-xl border bg-card p-6 text-center"
        aria-labelledby="result-title"
      >
        {r ? (
          <>
            {r.passed ? (
              <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
            ) : (
              <XCircle className="size-12 text-destructive" aria-hidden="true" />
            )}
            <h1 id="result-title" className="text-2xl font-semibold">
              {r.passed ? 'You passed' : 'Not passed this time'}
            </h1>
            <p className="text-lg">{scoreText(r)}</p>
            <p className="text-sm text-muted-foreground">Pass mark {r.passingScore}%</p>
          </>
        ) : (
          <>
            <Hourglass className="size-12 text-primary" aria-hidden="true" />
            <h1 id="result-title" className="text-2xl font-semibold">
              Answers submitted
            </h1>
            <p className="text-muted-foreground">{attempt.resultMessage}</p>
          </>
        )}
        {attempt.timedOut && (
          <p className="text-sm text-warning">
            Time ran out, so your saved answers were submitted.
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          {assessmentPath && (
            <Button asChild>
              <Link to={assessmentPath}>Back to the assessment</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to={backTo}>
              {backTo === '/student/courses' ? 'My courses' : 'Course outline'}
            </Link>
          </Button>
        </div>
      </section>
      {attempt.questions?.length > 0 && (
        <section className="grid gap-3" aria-labelledby="answers-title">
          <h2 id="answers-title" className="text-lg font-semibold">
            Your answers
          </h2>
          <ol className="grid gap-3">
            {attempt.questions.map((q, i) => (
              <QuestionResult key={q.id} question={q} index={i} />
            ))}
          </ol>
        </section>
      )}
    </>
  )
}

/** `/student/attempts/:attemptId?course=`: take an attempt, then see its result. */
export function StudentAttemptPage() {
  const { attemptId } = useParams()
  const [search] = useSearchParams()
  const courseId = search.get('course')
  const query = useStudentAttempt(attemptId)
  const backTo = courseId ? `/student/courses/${courseId}` : '/student/courses'
  const assessmentPath =
    courseId && query.data
      ? `/student/courses/${courseId}/assessments/${query.data.assessmentId}`
      : null

  if (query.isPending) {
    return (
      <StudentShell>
        <div className="grid gap-4" aria-busy="true" aria-label="Loading attempt">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </StudentShell>
    )
  }
  if (query.isError) {
    return (
      <StudentShell errors={[query.error]}>
        <BackLink to={backTo}>Back</BackLink>
        <ErrorState
          error={query.error}
          title="Could not load the attempt"
          onRetry={() => query.refetch()}
        />
      </StudentShell>
    )
  }

  const attempt = query.data
  return (
    <StudentShell>
      {attempt.status === 'in_progress' ? (
        <TakingView
          key={attempt.id}
          attempt={attempt}
          readAt={query.dataUpdatedAt}
          backTo={assessmentPath ?? backTo}
        />
      ) : (
        <ResultView attempt={attempt} backTo={backTo} assessmentPath={assessmentPath} />
      )}
    </StudentShell>
  )
}
