import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PublishStateBadge } from '@/components/contentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import { languageName } from '@/lib/content'
import { handleFormError, toastApiError } from '@/lib/formErrors'
import { MARKDOWN_HINT, titleSchema } from '@/features/courses/CourseFormFields'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { useDeletePage, usePage, usePageTranslationAction, useSavePageDraft } from './hooks'
import { usePlatformLanguages } from './usePlatformLanguages'

const schema = z.object({
  title: titleSchema,
  body: z.string().max(200_000, 'Use at most 200,000 characters'),
})

/**
 * Draft editor for one language with publish / unpublish / remove.
 * @param {{ page: import('@/api/types').PageDetail, lang: string, langName: string }} props
 */
function TranslationEditor({ page, lang, langName }) {
  const translation = page.translations.find((t) => t.languageCode === lang)
  const save = useSavePageDraft(page.slug)
  const action = usePageTranslationAction(page.slug)
  const [confirm, setConfirm] = useState(/** @type {null | 'unpublish' | 'delete'} */ (null))
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: translation?.draftTitle ?? '', body: translation?.draftBody ?? '' },
  })
  const blocker = useUnsavedChangesWarning(isDirty)

  const saveDraft = async (values) => {
    const updated = await save.mutateAsync({ lang, ...values })
    const t = updated.translations.find((x) => x.languageCode === lang)
    reset({ title: t?.draftTitle ?? '', body: t?.draftBody ?? '' })
  }

  const onSave = async (values) => {
    try {
      await saveDraft(values)
      toast.success('Draft saved')
    } catch (error) {
      handleFormError(error, { setError, fields: ['title', 'body'] })
    }
  }

  // Publishing saves pending edits first, so what you see is what goes live.
  const onPublish = handleSubmit(async (values) => {
    try {
      if (isDirty) await saveDraft(values)
      await action.mutateAsync({ lang, action: 'publish' })
      toast.success(`${langName} version published`)
    } catch (error) {
      handleFormError(error, { setError, fields: ['title', 'body'] })
    }
  })

  const busy = save.isPending || action.isPending

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1.5">
          <CardTitle>
            <h2>{langName}</h2>
          </CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-2">
            {translation ? (
              <>
                <PublishStateBadge
                  published={translation.isPublished}
                  changed={translation.hasUnpublishedChanges}
                />
                {translation.publishedAt && (
                  <span>
                    Published <FormattedDate value={translation.publishedAt} />
                  </span>
                )}
              </>
            ) : (
              `No ${langName} version yet. Students see the default language.`
            )}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form onSubmit={handleSubmit(onSave)} noValidate className="grid gap-4">
          <FormField id="page-draft-title" label="Title" error={errors.title?.message}>
            <Input autoComplete="off" {...register('title')} />
          </FormField>
          <FormField
            id="page-draft-body"
            label="Content"
            error={errors.body?.message}
            description={MARKDOWN_HINT}
          >
            <Textarea rows={18} className="font-mono text-sm" {...register('body')} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <SubmitButton
              variant="outline"
              pending={save.isPending && !action.isPending}
              disabled={busy || !isDirty}
            >
              Save draft
            </SubmitButton>
            <SubmitButton
              type="button"
              pending={action.isPending}
              disabled={
                busy || (!isDirty && translation?.isPublished && !translation.hasUnpublishedChanges)
              }
              onClick={onPublish}
            >
              {isDirty ? 'Save and publish' : 'Publish'}
            </SubmitButton>
            {translation?.isPublished && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setConfirm('unpublish')}
              >
                Unpublish
              </Button>
            )}
            {translation && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => setConfirm('delete')}
              >
                Remove {langName}
              </Button>
            )}
          </div>
        </form>

        {translation?.isPublished && translation.hasUnpublishedChanges && (
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="link" className="h-auto p-0">
                Show the published version
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 grid gap-2 rounded-md border bg-muted/40 p-3 text-sm">
              <p className="font-medium">{translation.publishedTitle}</p>
              <div className="max-h-80 overflow-y-auto whitespace-pre-wrap">
                {translation.publishedBody}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === 'delete' ? `Remove the ${langName} version?` : `Unpublish ${langName}?`}
        description={
          confirm === 'delete'
            ? 'The draft and published text in this language are deleted. Students then see the default language.'
            : 'Students with this language then see the default language. The draft is kept.'
        }
        confirmLabel={confirm === 'delete' ? 'Remove' : 'Unpublish'}
        destructive={confirm === 'delete'}
        pending={action.isPending}
        onConfirm={async () => {
          try {
            await action.mutateAsync({ lang, action: confirm })
            toast.success(confirm === 'delete' ? `${langName} removed` : `${langName} unpublished`)
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Leave without saving?"
        description="Your changes to this page are not saved."
        confirmLabel="Leave"
        destructive
        onConfirm={async () => blocker.proceed?.()}
      />
    </Card>
  )
}

/** `/pages/:slug`: edit a content page per language. The language is kept in `?lang=`. */
export function PageEditorPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: page, isPending, isError, error, refetch } = usePage(slug)
  const { languages, defaultCode } = usePlatformLanguages()
  const remove = useDeletePage(slug)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }
  if (isError) {
    const apiError = toApiError(error)
    if (apiError.code === ErrorCodes.NOT_FOUND || apiError.status === 400) return <NotFoundPage />
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load the page" />
  }

  const lang = searchParams.get('lang') || page.translations[0]?.languageCode || defaultCode || 'en'
  const langName = languageName(lang, languages)
  const title =
    page.translations.find((t) => t.languageCode === lang)?.draftTitle ??
    page.translations[0]?.draftTitle ??
    page.slug

  return (
    <>
      <Link
        to="/pages"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Pages
      </Link>
      <PageHeader
        title={title}
        description={
          <span className="font-mono text-sm">
            {page.slug}
            {page.isSystem && ' · required page'}
          </span>
        }
        actions={
          !page.isSystem && (
            <Button variant="outline" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden="true" /> Delete page
            </Button>
          )
        }
      />
      <div className="mb-4">
        <LanguageSelect
          id="page-language"
          label="Editing language"
          value={lang}
          onChange={(code) => setSearchParams({ lang: code }, { replace: true })}
          languages={languages}
          translated={page.translations.map((t) => t.languageCode)}
        />
      </div>
      <TranslationEditor
        key={`${lang}|${page.translations.find((t) => t.languageCode === lang)?.updatedAt ?? 'new'}`}
        page={page}
        lang={lang}
        langName={langName}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this page?"
        description="The page is removed in every language, published versions included."
        confirmLabel="Delete page"
        destructive
        pending={remove.isPending}
        onConfirm={async () => {
          try {
            await remove.mutateAsync()
            toast.success('Page deleted')
            navigate('/pages', { replace: true })
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
