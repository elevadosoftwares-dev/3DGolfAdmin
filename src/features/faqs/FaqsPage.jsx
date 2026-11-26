import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LanguageCode } from '@/components/contentBadges'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { emptyToNull, languageName, moveItem } from '@/lib/content'
import { handleFormError, toastApiError } from '@/lib/formErrors'
import { usePlatformLanguages } from '@/features/pages/usePlatformLanguages'
import {
  useCreateFaq,
  useDeleteFaq,
  useDeleteFaqTranslation,
  useFaqs,
  useReorderFaqs,
  useSaveFaqTranslation,
  useUpdateFaq,
} from './hooks'

const schema = z.object({
  question: z.string().trim().min(1, 'Enter the question').max(500, 'Use at most 500 characters'),
  answer: z.string().trim().min(1, 'Enter the answer').max(20_000, 'Use at most 20,000 characters'),
  category: z.string().trim().max(100, 'Use at most 100 characters'),
  isPublished: z.boolean(),
})

/**
 * Add a FAQ, or edit one FAQ's text in `lang` and its shared category / visibility.
 * @param {{ faq?: import('@/api/types').Faq, lang: string, langName: string, categories: string[], onDone: () => void }} props
 */
function FaqForm({ faq, lang, langName, categories, onDone }) {
  const create = useCreateFaq()
  const saveText = useSaveFaqTranslation()
  const update = useUpdateFaq()
  const current = faq?.translations[lang]
  const pending = create.isPending || saveText.isPending || update.isPending
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, dirtyFields },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      question: current?.question ?? '',
      answer: current?.answer ?? '',
      category: faq?.category ?? '',
      isPublished: faq?.isPublished ?? false,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (!faq) {
        await create.mutateAsync({
          languageCode: lang,
          question: values.question,
          answer: values.answer,
          category: emptyToNull(values.category),
          isPublished: values.isPublished,
        })
        toast.success('FAQ added')
      } else {
        if (dirtyFields.question || dirtyFields.answer || !current) {
          await saveText.mutateAsync({
            id: faq.id,
            lang,
            question: values.question,
            answer: values.answer,
          })
        }
        if (dirtyFields.category || dirtyFields.isPublished) {
          await update.mutateAsync({
            id: faq.id,
            category: emptyToNull(values.category),
            isPublished: values.isPublished,
          })
        }
        toast.success('FAQ saved')
      }
      onDone()
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['question', 'answer', 'category', 'isPublished'],
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField
        id="faq-question"
        label={`Question (${langName})`}
        error={errors.question?.message}
      >
        <Input autoComplete="off" {...register('question')} />
      </FormField>
      <FormField id="faq-answer" label={`Answer (${langName})`} error={errors.answer?.message}>
        <Textarea rows={6} {...register('answer')} />
      </FormField>
      <FormField
        id="faq-category"
        label="Category"
        optional
        error={errors.category?.message}
        description="Shared by all languages. Groups questions in the student portal."
      >
        <Input autoComplete="off" list="faq-categories" {...register('category')} />
      </FormField>
      <datalist id="faq-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div className="flex items-center gap-3">
        <Controller
          control={control}
          name="isPublished"
          render={({ field }) => (
            <Switch
              id="faq-published"
              className="touch-target"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
        <Label htmlFor="faq-published">Show in the student portal</Label>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={pending}>{faq ? 'Save' : 'Add FAQ'}</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** `/faqs`: questions and answers shown in the student portal, per language. */
export function FaqsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { languages, defaultCode } = usePlatformLanguages()
  const { data: faqs, isPending, isError, error, refetch } = useFaqs()
  const reorder = useReorderFaqs()
  const update = useUpdateFaq()
  const remove = useDeleteFaq()
  const removeText = useDeleteFaqTranslation()
  const [editing, setEditing] = useState(
    /** @type {null | 'new' | import('@/api/types').Faq} */ (null),
  )
  const [confirm, setConfirm] = useState(
    /** @type {null | { kind: 'faq' | 'text', faq: import('@/api/types').Faq }} */ (null),
  )

  const lang = searchParams.get('lang') || defaultCode || 'en'
  const langName = languageName(lang, languages)
  const categories = [...new Set((faqs ?? []).map((f) => f.category).filter(Boolean))].sort()
  const translatedCodes = [...new Set((faqs ?? []).flatMap((f) => Object.keys(f.translations)))]

  const move = async (index, direction) => {
    const next = moveItem(faqs, index, direction)
    if (!next) return
    try {
      await reorder.mutateAsync(next)
    } catch (err) {
      toastApiError(err)
    }
  }

  const togglePublished = async (faq) => {
    try {
      await update.mutateAsync({ id: faq.id, isPublished: !faq.isPublished })
      toast.success(faq.isPublished ? 'Hidden from students' : 'Shown to students')
    } catch (err) {
      toastApiError(err)
    }
  }

  return (
    <>
      <PageHeader
        title="FAQs"
        description="Questions and answers in the student portal. Order and visibility are shared by all languages."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden="true" /> Add FAQ
          </Button>
        }
      />
      <div className="mb-4">
        <LanguageSelect
          id="faq-language"
          label="Editing language"
          value={lang}
          onChange={(code) => setSearchParams({ lang: code }, { replace: true })}
          languages={languages}
          translated={translatedCodes}
        />
      </div>

      {isPending ? (
        <div className="grid gap-3" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <ErrorState error={error} onRetry={() => refetch()} title="Could not load FAQs" />
        </Card>
      ) : faqs.length === 0 ? (
        <Card>
          <EmptyState title="No FAQs yet" description="Add the questions students ask most." />
        </Card>
      ) : (
        <ol className="grid gap-3" aria-label="FAQs">
          {faqs.map((faq, index) => {
            const text = faq.translations[lang]
            const fallback = text ? null : Object.entries(faq.translations)[0]
            return (
              <li key={faq.id}>
                <Card className="gap-2 p-4">
                  <div className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 gap-1">
                      <p className="font-medium wrap-anywhere">
                        {text ? (
                          text.question
                        ) : (
                          <span className="text-muted-foreground">
                            {fallback?.[1].question ?? 'Untitled'}{' '}
                            <span className="inline-flex items-center gap-1 text-xs">
                              (not translated
                              {fallback && (
                                <>
                                  , shows <LanguageCode code={fallback[0]} muted />
                                </>
                              )}
                              )
                            </span>
                          </span>
                        )}
                      </p>
                      <p className="line-clamp-2 text-sm text-muted-foreground wrap-anywhere">
                        {(text ?? fallback?.[1])?.answer}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Move FAQ ${index + 1} up`}
                        disabled={index === 0 || reorder.isPending}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Move FAQ ${index + 1} down`}
                        disabled={index === faqs.length - 1 || reorder.isPending}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Actions for FAQ ${index + 1}`}
                          >
                            <MoreHorizontal aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setEditing(faq)}>
                            <Pencil aria-hidden="true" />{' '}
                            {text ? 'Edit' : `Translate into ${langName}`}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => togglePublished(faq)}>
                            {faq.isPublished ? 'Hide from students' : 'Show to students'}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {text && Object.keys(faq.translations).length > 1 && (
                            <DropdownMenuItem onSelect={() => setConfirm({ kind: 'text', faq })}>
                              Remove {langName} text
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setConfirm({ kind: 'faq', faq })}
                          >
                            <Trash2 aria-hidden="true" /> Delete FAQ
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {faq.isPublished ? (
                      <Badge
                        variant="outline"
                        className="border-transparent bg-success-soft text-success"
                      >
                        Shown
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-transparent bg-muted text-muted-foreground"
                      >
                        Hidden
                      </Badge>
                    )}
                    {faq.category && <Badge variant="secondary">{faq.category}</Badge>}
                    {Object.keys(faq.translations).map((code) => (
                      <LanguageCode key={code} code={code} muted={code !== lang} />
                    ))}
                  </div>
                </Card>
              </li>
            )
          })}
        </ol>
      )}

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add FAQ' : 'Edit FAQ'}</DialogTitle>
            <DialogDescription>
              Text is saved in {langName}. Switch the editing language to translate it.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <FaqForm
              key={editing === 'new' ? 'new' : `${editing.id}|${lang}`}
              faq={editing === 'new' ? undefined : editing}
              lang={lang}
              langName={langName}
              categories={categories}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.kind === 'text' ? `Remove the ${langName} text?` : 'Delete this FAQ?'}
        description={
          confirm?.kind === 'text'
            ? 'Students with this language then see the default-language text.'
            : 'The question is removed in every language.'
        }
        confirmLabel={confirm?.kind === 'text' ? 'Remove' : 'Delete'}
        destructive
        pending={remove.isPending || removeText.isPending}
        onConfirm={async () => {
          try {
            if (confirm.kind === 'text') {
              await removeText.mutateAsync({ id: confirm.faq.id, lang })
              toast.success(`${langName} text removed`)
            } else {
              await remove.mutateAsync(confirm.faq.id)
              toast.success('FAQ deleted')
            }
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
