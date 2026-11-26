import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { usePermission } from '@/auth/usePermission'
import { QuestionTypeBadge } from '@/components/assessmentBadges'
import { EmptyState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { promptPreview } from '@/lib/assessments'
import { moveItem, plural } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { QuestionSummary } from './QuestionSummary'
import { useAssessmentMutations, useBank, useBanks } from './hooks'

/**
 * Pick questions from a bank.
 * @param {{ open: boolean, onOpenChange: (o: boolean) => void, assessment: import('@/api/types').AssessmentDetail, onAdd: (ids: string[]) => Promise<void>, pending: boolean }} props
 */
function AddQuestionsDialog({ open, onOpenChange, assessment, onAdd, pending }) {
  const { data: banks } = useBanks({ pageSize: 100 }, { enabled: open })
  const sorted = [...(banks?.data ?? [])].sort(
    (a, b) =>
      Number(b.course?.id === assessment.course.id) - Number(a.course?.id === assessment.course.id),
  )
  const [bankId, setBankId] = useState('')
  const chosenBank = bankId || sorted[0]?.id || ''
  const { data: bank, isPending } = useBank(open ? chosenBank : null)
  const [selected, setSelected] = useState(() => new Set())
  const added = new Set(assessment.questions.map((q) => q.id))
  const available = bank?.questions.filter((q) => !added.has(q.id)) ?? []

  const toggle = (id, on) => {
    const next = new Set(selected)
    if (on) next.add(id)
    else next.delete(id)
    setSelected(next)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setSelected(new Set())
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add questions</DialogTitle>
          <DialogDescription>
            Choose a bank and tick the questions to add. They are added at the end.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="add-questions-bank">Question bank</Label>
          <Select
            value={chosenBank || undefined}
            onValueChange={(v) => {
              setBankId(v)
              setSelected(new Set())
            }}
          >
            <SelectTrigger id="add-questions-bank" className="w-full">
              <SelectValue placeholder={banks ? 'No question banks yet' : 'Loading…'} />
            </SelectTrigger>
            <SelectContent>
              {sorted.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.title} ({b.questionCount})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {banks?.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Create a question bank first under{' '}
            <Link className="text-primary hover:underline" to="/question-banks">
              Question banks
            </Link>
            .
          </p>
        ) : chosenBank && isPending ? (
          <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading questions…
          </p>
        ) : available.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {bank?.questions.length
              ? 'Every question of this bank is already added.'
              : 'This bank has no questions.'}
          </p>
        ) : (
          <ul className="grid gap-2" aria-label="Questions in this bank">
            {available.map((q) => (
              <li key={q.id} className="flex items-start gap-3 rounded-md border p-3">
                <Checkbox
                  id={`pick-${q.id}`}
                  checked={selected.has(q.id)}
                  onCheckedChange={(c) => toggle(q.id, c === true)}
                  className="mt-0.5 size-5"
                />
                <label htmlFor={`pick-${q.id}`} className="grid min-w-0 gap-1 text-sm">
                  <span className="wrap-anywhere">{promptPreview(q.prompt)}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    <QuestionTypeBadge type={q.type} />
                    <span className="text-xs text-muted-foreground">
                      {plural(q.points, 'point')}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={pending}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            disabled={selected.size === 0 || pending}
            onClick={async () => {
              try {
                await onAdd(available.filter((q) => selected.has(q.id)).map((q) => q.id))
                setSelected(new Set())
                onOpenChange(false)
              } catch {
                // Already shown as a toast; keep the dialog open.
              }
            }}
          >
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Add {selected.size ? plural(selected.size, 'question') : 'questions'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** @param {{ assessment: import('@/api/types').AssessmentDetail }} props */
export function AssessmentQuestionsTab({ assessment }) {
  const canManage = usePermission(Permissions.ASSESSMENTS_MANAGE)
  const editable = canManage && assessment.status !== 'archived'
  const { setQuestions } = useAssessmentMutations(assessment.id)
  const [adding, setAdding] = useState(false)
  const ids = assessment.questions.map((q) => q.id)

  const save = async (next, message) => {
    try {
      await setQuestions.mutateAsync(next)
      if (message) toast.success(message)
    } catch (error) {
      toastApiError(error)
      throw error
    }
  }
  const move = (index, direction) => {
    const next = moveItem(ids, index, direction)
    if (next) save(next).catch(() => {})
  }

  return (
    <section className="grid gap-4" aria-label="Questions">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {plural(assessment.questionCount, 'question')} · {plural(assessment.totalPoints, 'point')}
          {assessment.questionsPerAttempt &&
            ` · each attempt draws ${assessment.questionsPerAttempt} at random`}
          {assessment.status === 'published' && ' · changes apply to new attempts'}
        </p>
        {editable && (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" /> Add questions
          </Button>
        )}
      </div>

      {assessment.questions.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <EmptyState
            title="No questions yet"
            description="Add questions from your question banks. At least one is needed to publish."
          />
        </div>
      ) : (
        <ol className="grid gap-3" aria-busy={setQuestions.isPending}>
          {assessment.questions.map((q, i) => (
            <li
              key={q.id}
              className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <QuestionSummary
                question={q}
                number={i + 1}
                extra={
                  <Link
                    to={`/question-banks/${q.bankId}`}
                    className="touch-target text-xs text-primary hover:underline"
                  >
                    {q.bankTitle}
                  </Link>
                }
              />
              {editable && (
                <div className="flex items-start gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={i === 0 || setQuestions.isPending}
                    onClick={() => move(i, -1)}
                    aria-label={`Move question ${i + 1} up`}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={i === ids.length - 1 || setQuestions.isPending}
                    onClick={() => move(i, 1)}
                    aria-label={`Move question ${i + 1} down`}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={setQuestions.isPending}
                    onClick={() =>
                      save(
                        ids.filter((id) => id !== q.id),
                        'Question removed from this assessment',
                      ).catch(() => {})
                    }
                    aria-label={`Remove question ${i + 1} from this assessment`}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <AddQuestionsDialog
        open={adding}
        onOpenChange={setAdding}
        assessment={assessment}
        pending={setQuestions.isPending}
        onAdd={(newIds) => save([...ids, ...newIds], `${plural(newIds.length, 'question')} added`)}
      />
    </section>
  )
}
