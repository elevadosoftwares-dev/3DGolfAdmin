import { useState } from 'react'
import { toast } from 'sonner'
import { Plus, X } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  draftToInput,
  optionKey,
  QUESTION_TYPE_OPTIONS,
  QUESTION_TYPES,
  questionToDraft,
  validateQuestion,
} from '@/lib/assessments'
import { plural } from '@/lib/content'

const radioClass = 'size-6 shrink-0 accent-[var(--primary)] lg:size-4'

/**
 * Option rows for single and multiple answer questions.
 * @param {{ draft: import('@/lib/assessments').QuestionDraft, onChange: (d: import('@/lib/assessments').QuestionDraft) => void, error?: string }} props
 */
function OptionsEditor({ draft, onChange, error }) {
  const multiple = draft.type === 'multiple'
  const setOptions = (options) => onChange({ ...draft, options })
  const change = (key, patch) =>
    setOptions(
      draft.options.map((o) => {
        if (o.key === key) return { ...o, ...patch }
        // A single-answer question has one correct option.
        if (patch.isCorrect && !multiple) return { ...o, isCorrect: false }
        return o
      }),
    )

  return (
    <fieldset
      className="grid gap-2"
      aria-describedby={error ? 'question-options-error' : undefined}
    >
      <legend className="mb-1 text-sm font-medium">
        Options{' '}
        <span className="font-normal text-muted-foreground">
          ({multiple ? 'tick every correct option' : 'choose the correct option'})
        </span>
      </legend>
      <ol className="grid gap-2">
        {draft.options.map((o, i) => (
          <li key={o.key} className="flex items-center gap-2">
            {multiple ? (
              <Checkbox
                checked={o.isCorrect}
                onCheckedChange={(checked) => change(o.key, { isCorrect: checked === true })}
                aria-label={`Option ${i + 1} is correct`}
                className="size-6 lg:size-5"
              />
            ) : (
              <input
                type="radio"
                name="correct-option"
                className={radioClass}
                checked={o.isCorrect}
                onChange={() => change(o.key, { isCorrect: true })}
                aria-label={`Option ${i + 1} is the correct answer`}
              />
            )}
            <Input
              value={o.label}
              maxLength={1000}
              onChange={(e) => change(o.key, { label: e.target.value })}
              aria-label={`Option ${i + 1}`}
              placeholder={`Option ${i + 1}`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={draft.options.length <= 2}
              onClick={() => setOptions(draft.options.filter((x) => x.key !== o.key))}
              aria-label={`Remove option ${i + 1}`}
            >
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ol>
      {draft.options.length < 20 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() =>
            setOptions([...draft.options, { key: optionKey(), label: '', isCorrect: false }])
          }
        >
          <Plus aria-hidden="true" /> Add option
        </Button>
      )}
      {error && (
        <p id="question-options-error" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}

/**
 * @param {{ question?: import('@/api/types').Question, mutations: ReturnType<typeof import('./hooks').useBankMutations>, onDone: () => void }} props
 */
function QuestionForm({ question, mutations, onDone }) {
  const [draft, setDraft] = useState(() => questionToDraft(question))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const mutation = question ? mutations.updateQuestion : mutations.createQuestion
  const choice = draft.type === 'single' || draft.type === 'multiple'

  const onTypeChange = (type) => {
    // Switching from multiple to single keeps only the first correct option.
    let options = draft.options
    if (type === 'single') {
      const first = options.findIndex((o) => o.isCorrect)
      options = options.map((o, i) => ({ ...o, isCorrect: i === (first < 0 ? 0 : first) }))
    }
    setDraft({ ...draft, type, options })
    setErrors({})
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    const found = validateQuestion(draft)
    setErrors(found)
    if (Object.keys(found).length) return
    const body = draftToInput(draft)
    try {
      if (question) await mutation.mutateAsync({ questionId: question.id, body })
      else await mutation.mutateAsync(body)
      toast.success(question ? 'Question saved' : 'Question added')
      onDone()
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.VALIDATION_ERROR && apiError.details.length) {
        setErrors(
          Object.fromEntries(apiError.details.map((d) => [d.field.split('.')[0], d.message])),
        )
      } else if (apiError.code === ErrorCodes.INVALID_OPTIONS) {
        const field = apiError.details[0]?.field === 'correctAnswer' ? 'correctAnswer' : 'options'
        setErrors({ [field]: apiError.message })
      } else {
        setErrors({ form: apiError.message })
      }
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {question?.usedInAssessments > 0 && (
        <Alert>
          <AlertDescription>
            Used in {plural(question.usedInAssessments, 'assessment')}. Changes apply to attempts
            started from now on; past results keep the version students answered.
          </AlertDescription>
        </Alert>
      )}
      <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <FormField id="question-type" label="Type" description={QUESTION_TYPES[draft.type].hint}>
          <Select value={draft.type} onValueChange={onTypeChange}>
            <SelectTrigger id="question-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUESTION_TYPE_OPTIONS.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="question-points" label="Points" error={errors.points}>
          <Input
            inputMode="numeric"
            value={draft.points}
            onChange={(e) => setDraft({ ...draft, points: e.target.value })}
          />
        </FormField>
      </div>
      <FormField
        id="question-prompt"
        label="Question"
        error={errors.prompt}
        description="Markdown is supported (bold, lists, links)."
      >
        <Textarea
          rows={3}
          maxLength={10000}
          value={draft.prompt}
          onChange={(e) => setDraft({ ...draft, prompt: e.target.value })}
        />
      </FormField>

      {choice && <OptionsEditor draft={draft} onChange={setDraft} error={errors.options} />}
      {draft.type === 'true_false' && (
        <fieldset
          className="grid gap-2"
          aria-describedby={errors.correctAnswer ? 'question-tf-error' : undefined}
        >
          <legend className="mb-1 text-sm font-medium">Correct answer</legend>
          <div className="flex gap-6">
            {['true', 'false'].map((value) => (
              <label
                key={value}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  type="radio"
                  name="true-false"
                  className={radioClass}
                  checked={draft.correctAnswer === value}
                  onChange={() => setDraft({ ...draft, correctAnswer: value })}
                />
                {value === 'true' ? 'True' : 'False'}
              </label>
            ))}
          </div>
          {errors.correctAnswer && (
            <p id="question-tf-error" className="text-sm font-medium text-destructive">
              {errors.correctAnswer}
            </p>
          )}
        </fieldset>
      )}

      <FormField
        id="question-explanation"
        label="Explanation"
        optional
        error={errors.explanation}
        description="Shown after grading when the assessment shows feedback or answers."
      >
        <Textarea
          rows={2}
          maxLength={10000}
          value={draft.explanation}
          onChange={(e) => setDraft({ ...draft, explanation: e.target.value })}
        />
      </FormField>

      {errors.form && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errors.form}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>
          {question ? 'Save question' : 'Add question'}
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Add (no `question`) or edit a question.
 * @param {{ open: boolean, onOpenChange: (open: boolean) => void, question?: import('@/api/types').Question, mutations: ReturnType<typeof import('./hooks').useBankMutations> }} props
 */
export function QuestionDialog({ open, onOpenChange, question, mutations }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{question ? 'Edit question' : 'Add question'}</DialogTitle>
          <DialogDescription>
            Choice questions are marked automatically; written answers are marked by a person.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <QuestionForm
            key={question?.id ?? 'new'}
            question={question}
            mutations={mutations}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
