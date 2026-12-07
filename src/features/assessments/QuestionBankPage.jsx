import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Languages, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PageHeader } from '@/components/PageHeader'
import { TranslateDialog, TranslatedLanguages } from '@/components/TranslateDialog'
import { EmptyState, ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { moveItem, plural } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { BankDialog } from './BankDialog'
import { QuestionDialog } from './QuestionDialog'
import { QuestionSummary } from './QuestionSummary'
import { useBank, useBankMutations } from './hooks'

/** `/question-banks/:id`: a bank's questions, with add, edit, reorder and delete. */
export function QuestionBankPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const canManage = usePermission(Permissions.ASSESSMENTS_MANAGE)
  const { data: bank, isPending, isError, error, refetch } = useBank(id)
  const mutations = useBankMutations(id)
  const [dialog, setDialog] = useState(
    /** @type {null | { kind: 'bank' } | { kind: 'question', question?: import('@/api/types').Question } | { kind: 'translate', question: import('@/api/types').Question } | { kind: 'delete-question', question: import('@/api/types').Question } | { kind: 'delete-bank' }} */ (
      null
    ),
  )

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading question bank">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }
  if (isError) {
    const code = toApiError(error).code
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load the bank" />
  }

  const move = async (index, direction) => {
    const next = moveItem(bank.questions, index, direction)
    if (!next) return
    try {
      await mutations.reorder.mutateAsync(next.map((q) => q.id))
    } catch (err) {
      toastApiError(err)
    }
  }
  const usedQuestions = bank.questions.filter((q) => q.usedInAssessments > 0).length

  return (
    <>
      <Link
        to="/question-banks"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Question banks
      </Link>
      <PageHeader
        title={bank.title}
        description={
          <>
            {plural(bank.questionCount, 'question')}
            {bank.course && ` · ${bank.course.title ?? bank.course.slug}`}
            {bank.description && <span className="mt-1 block">{bank.description}</span>}
          </>
        }
        actions={
          canManage && (
            <>
              <Button variant="outline" onClick={() => setDialog({ kind: 'bank' })}>
                <Pencil aria-hidden="true" /> Edit
              </Button>
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: 'delete-bank' })}
                disabled={usedQuestions > 0}
                title={usedQuestions > 0 ? 'Some questions are used in assessments' : undefined}
              >
                <Trash2 aria-hidden="true" /> Delete
              </Button>
              <Button onClick={() => setDialog({ kind: 'question' })}>
                <Plus aria-hidden="true" /> Add question
              </Button>
            </>
          )
        }
      />

      {bank.questions.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <EmptyState
            title="No questions yet"
            description="Add single answer, multiple answer, true/false or written questions."
          >
            {canManage && (
              <Button className="mt-2" onClick={() => setDialog({ kind: 'question' })}>
                <Plus aria-hidden="true" /> Add question
              </Button>
            )}
          </EmptyState>
        </div>
      ) : (
        <ol className="grid gap-3" aria-label="Questions" aria-busy={mutations.reorder.isPending}>
          {bank.questions.map((q, i) => (
            <li
              key={q.id}
              className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <QuestionSummary
                question={q}
                number={i + 1}
                extra={
                  <>
                    {q.usedInAssessments > 0 && (
                      <Badge variant="outline" className="font-normal">
                        In {plural(q.usedInAssessments, 'assessment')}
                      </Badge>
                    )}
                    <TranslatedLanguages translations={q.translations} />
                  </>
                }
              />
              {canManage && (
                <div className="flex flex-wrap items-start gap-1 sm:flex-col sm:items-end">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === 0 || mutations.reorder.isPending}
                      onClick={() => move(i, -1)}
                      aria-label={`Move question ${i + 1} up`}
                    >
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === bank.questions.length - 1 || mutations.reorder.isPending}
                      onClick={() => move(i, 1)}
                      aria-label={`Move question ${i + 1} down`}
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: 'question', question: q })}
                      aria-label={`Edit question ${i + 1}`}
                    >
                      <Pencil aria-hidden="true" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: 'translate', question: q })}
                      aria-label={`Translate question ${i + 1}`}
                    >
                      <Languages aria-hidden="true" /> Translate
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDialog({ kind: 'delete-question', question: q })}
                      disabled={q.usedInAssessments > 0}
                      title={q.usedInAssessments > 0 ? 'Used in an assessment' : undefined}
                      aria-label={`Delete question ${i + 1}`}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <BankDialog
        open={dialog?.kind === 'bank'}
        onOpenChange={(open) => !open && setDialog(null)}
        bank={bank}
      />
      <QuestionDialog
        open={dialog?.kind === 'question'}
        onOpenChange={(open) => !open && setDialog(null)}
        question={dialog?.kind === 'question' ? dialog.question : undefined}
        mutations={mutations}
      />
      {dialog?.kind === 'translate' && (
        <TranslateDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title="Translate question"
          description="Students taking the quiz in this language see this text. The correct answers stay the same."
          fields={[
            {
              name: 'prompt',
              label: 'Question',
              original: dialog.question.prompt,
              multiline: true,
              maxLength: 10000,
              required: true,
            },
            {
              name: 'explanation',
              label: 'Explanation',
              original: dialog.question.explanation,
              multiline: true,
              maxLength: 10000,
            },
          ]}
          lists={
            ['single', 'multiple'].includes(dialog.question.type)
              ? [
                  {
                    name: 'options',
                    label: 'Answer options',
                    originals: dialog.question.options.map((o) => o.label),
                    maxLength: 1000,
                  },
                ]
              : []
          }
          translations={dialog.question.translations}
          pending={mutations.translateQuestion.isPending}
          onSave={(lang, body) =>
            mutations.translateQuestion.mutateAsync({ questionId: dialog.question.id, lang, body })
          }
        />
      )}
      <ConfirmDialog
        open={dialog?.kind === 'delete-question'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Delete this question?"
        description="It is removed from the bank. Past attempts keep their own copy."
        confirmLabel="Delete question"
        destructive
        pending={mutations.deleteQuestion.isPending}
        onConfirm={async () => {
          try {
            await mutations.deleteQuestion.mutateAsync(dialog.question.id)
            toast.success('Question deleted')
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete-bank'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Delete this question bank?"
        description={`The bank and its ${plural(bank.questionCount, 'question')} are deleted. This cannot be undone.`}
        confirmLabel="Delete bank"
        destructive
        pending={mutations.remove.isPending}
        onConfirm={async () => {
          try {
            await mutations.remove.mutateAsync()
            toast.success('Question bank deleted')
            navigate('/question-banks', { replace: true })
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
