import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Loader2, RotateCcw, Send } from 'lucide-react'
import { toast } from 'sonner'
import { previewEmailTemplate } from '@/api/endpoints/notifications'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useMe } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { toastApiError } from '@/lib/formErrors'
import { EMAIL_CATEGORY, PREFERENCE_LABEL, insertPlaceholder } from '@/lib/notifications'
import { Permissions } from '@/lib/permissions'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { useAdminLanguages } from '@/features/languages/hooks'
import {
  useEmailTemplate,
  useResetTemplateText,
  useSaveTemplateText,
  useSendTestEmail,
  useSetTemplateEnabled,
} from './hooks'

/** @template T @param {T} value @param {number} ms @returns {T} */
function useDebounced(value, ms) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

/** The saved text for a language and where it comes from. */
function savedText(template, lang) {
  const own = template.translations.find((t) => t.languageCode === lang)
  if (own) return { subject: own.subject, body: own.body, source: 'own', meta: own }
  const en = template.translations.find((t) => t.languageCode === 'en')
  if (en) return { subject: en.subject, body: en.body, source: 'english', meta: en }
  return { ...template.defaultText, source: 'default', meta: null }
}

/** `/emails/templates/:key`: edit one email's text per language, preview it and send a test. */
export function EmailTemplateEditorPage() {
  const { key } = useParams()
  const { data: template, isPending, isError, error, refetch } = useEmailTemplate(key)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading template">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }
  if (isError) {
    if (toApiError(error).code === ErrorCodes.NOT_FOUND) return <NotFoundPage />
    return (
      <ErrorState error={error} onRetry={() => refetch()} title="Could not load the template" />
    )
  }
  return <Editor template={template} />
}

/** @param {{ template: import('@/api/types').EmailTemplateDetail }} props */
function Editor({ template }) {
  const me = useMe()
  const canManage = usePermission(Permissions.NOTIFICATIONS_MANAGE)
  // The language list needs courses.read; without it only English (and edited languages) show.
  const languages = useAdminLanguages({ enabled: usePermission(Permissions.COURSES_READ) })
  const [searchParams] = useSearchParams()
  const [lang, setLang] = useState(() => searchParams.get('lang') || 'en')
  const saved = savedText(template, lang)
  // Unsaved text per language, so switching language keeps what was typed.
  const [drafts, setDrafts] = useState(
    /** @type {Record<string, { subject: string, body: string }>} */ ({}),
  )
  const draft = drafts[lang] ?? { subject: saved.subject, body: saved.body }
  const dirty =
    draft.subject !== saved.subject ||
    draft.body !== saved.body ||
    (saved.source !== 'own' && Boolean(drafts[lang]))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [confirmReset, setConfirmReset] = useState(false)
  const bodyRef = useRef(/** @type {HTMLTextAreaElement | null} */ (null))
  const subjectRef = useRef(/** @type {HTMLInputElement | null} */ (null))
  const lastFocused = useRef(/** @type {'subject' | 'body'} */ ('body'))

  const save = useSaveTemplateText(template.key)
  const reset = useResetTemplateText(template.key)
  const setEnabled = useSetTemplateEnabled(template.key)
  const sendTest = useSendTestEmail(template.key)

  const setDraft = (next) => {
    setDrafts((d) => ({ ...d, [lang]: { ...draft, ...next } }))
    setErrors({})
  }
  const clearDraft = () =>
    setDrafts((d) => {
      const { [lang]: _gone, ...rest } = d
      return rest
    })

  const preview = useDebounced({ lang, subject: draft.subject, body: draft.body }, 350)
  const previewQuery = useQuery({
    queryKey: ['email-templates', 'preview', template.key, preview],
    queryFn: () =>
      previewEmailTemplate(template.key, {
        language: preview.lang,
        subject: preview.subject,
        body: preview.body,
      }),
    placeholderData: keepPreviousData,
  })

  const insert = (name) => {
    const field = lastFocused.current
    const el = field === 'subject' ? subjectRef.current : bodyRef.current
    const text = draft[field]
    const start = el?.selectionStart ?? text.length
    const end = el?.selectionEnd ?? start
    const { text: next, caret } = insertPlaceholder(text, name, start, end)
    setDraft({ [field]: next })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(caret, caret)
    })
  }

  const onSave = async (event) => {
    event.preventDefault()
    const next = {}
    if (!draft.subject.trim()) next.subject = 'Enter a subject'
    if (!draft.body.trim()) next.body = 'Enter the text'
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await save.mutateAsync({ lang, subject: draft.subject.trim(), body: draft.body.trim() })
      clearDraft()
      toast.success(`Saved the ${lang} text`)
    } catch (err) {
      const apiError = toApiError(err)
      if (
        apiError.code === ErrorCodes.TEMPLATE_INVALID ||
        apiError.code === ErrorCodes.VALIDATION_ERROR
      ) {
        const fieldErrors = {}
        for (const d of apiError.details)
          if (d.field && !fieldErrors[d.field]) fieldErrors[d.field] = d.message
        setErrors(Object.keys(fieldErrors).length ? fieldErrors : { body: apiError.message })
      } else toastApiError(err)
    }
  }

  const onTest = async () => {
    try {
      const r = await sendTest.mutateAsync(
        dirty ? { language: lang, subject: draft.subject, body: draft.body } : { language: lang },
      )
      toast.success(`Test email sent to ${r.to}`)
    } catch (err) {
      toastApiError(err)
    }
  }

  const problems = previewQuery.data?.problems ?? []
  const languageList = languages.data?.data ?? languages.data ?? []
  const translated = template.translations.map((t) => t.languageCode)

  return (
    <>
      <Link
        to="/emails/templates"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Email templates
      </Link>
      <PageHeader title={template.name} description={template.description} />

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <span>{EMAIL_CATEGORY[template.category]}</span>
        <span>
          {template.preference
            ? `Students can turn it off: ${PREFERENCE_LABEL[template.preference]}`
            : 'Always sent, whatever the student’s settings'}
        </span>
        {template.optional ? (
          <span className="flex items-center gap-2">
            <Switch
              id="template-enabled"
              checked={template.enabled}
              disabled={!canManage || setEnabled.isPending}
              onCheckedChange={async (on) => {
                try {
                  await setEnabled.mutateAsync(on)
                  toast.success(
                    on ? 'Email switched on' : 'Email switched off: it won’t be sent to anyone',
                  )
                } catch (err) {
                  toastApiError(err)
                }
              }}
            />
            <Label htmlFor="template-enabled" className="text-foreground">
              {template.enabled ? 'On' : 'Off: not sent to anyone'}
            </Label>
          </span>
        ) : (
          <span>Can’t be switched off</span>
        )}
      </div>
      {template.sensitive && (
        <Alert className="mb-4">
          <AlertDescription>
            This email contains a one-time link. Its text is never shown in the email log and is
            deleted once sent.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="h-fit min-w-0">
          <CardHeader className="gap-3">
            <CardTitle className="text-base">Text</CardTitle>
            <LanguageSelect
              id="template-language"
              value={lang}
              onChange={(code) => {
                setLang(code)
                setErrors({})
              }}
              languages={
                languageList.length
                  ? languageList
                  : [
                      { code: 'en', name: 'English', isActive: true },
                      ...translated
                        .filter((c) => c !== 'en')
                        .map((code) => ({ code, name: code.toUpperCase(), isActive: true })),
                    ]
              }
              translated={translated}
            />
            <p className="text-sm text-muted-foreground">
              {saved.source === 'own' ? (
                <>
                  Edited text
                  {saved.meta?.updatedBy?.name && ` by ${saved.meta.updatedBy.name}`},{' '}
                  <FormattedDate value={saved.meta?.updatedAt} />.
                </>
              ) : saved.source === 'english' ? (
                'No text in this language yet: students who use it get the English text below.'
              ) : (
                'The default text. Save to use your own.'
              )}
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSave} noValidate className="grid gap-4">
              <fieldset disabled={!canManage} className="grid gap-4">
                <legend className="sr-only">Email text</legend>
                <FormField id="template-subject" label="Subject" error={errors.subject}>
                  <Input
                    ref={subjectRef}
                    maxLength={200}
                    value={draft.subject}
                    onFocus={() => (lastFocused.current = 'subject')}
                    onChange={(e) => setDraft({ subject: e.target.value })}
                  />
                </FormField>
                <FormField
                  id="template-body"
                  label="Text"
                  error={errors.body}
                  description="Plain text. Blank lines start a new paragraph."
                >
                  <Textarea
                    ref={bodyRef}
                    rows={12}
                    maxLength={20000}
                    value={draft.body}
                    onFocus={() => (lastFocused.current = 'body')}
                    onChange={(e) => setDraft({ body: e.target.value })}
                    className="font-mono text-sm"
                  />
                </FormField>
              </fieldset>

              <section aria-labelledby="variables-title" className="grid gap-2">
                <h3 id="variables-title" className="text-sm font-medium">
                  Placeholders
                </h3>
                <p className="text-sm text-muted-foreground">
                  Replaced with each student’s details when the email is sent.
                  {canManage && ' Click one to insert it where the cursor is.'}
                </p>
                <ul className="flex flex-wrap gap-2">
                  {template.variables.map((v) => (
                    <li key={v.name}>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!canManage}
                        onClick={() => insert(v.name)}
                        title={`${v.label} (e.g. ${v.sample})`}
                        className="h-auto py-1 font-mono text-xs"
                      >
                        {`{{${v.name}}}`}
                        {v.required && <span className="font-sans text-destructive">required</span>}
                        <span className="sr-only">: {v.label}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>

              {canManage && (
                <div className="flex flex-wrap gap-2">
                  <SubmitButton pending={save.isPending} disabled={!dirty}>
                    Save {lang} text
                  </SubmitButton>
                  {dirty && (
                    <Button type="button" variant="ghost" onClick={clearDraft}>
                      Discard changes
                    </Button>
                  )}
                  {saved.source === 'own' && !dirty && (
                    <Button type="button" variant="outline" onClick={() => setConfirmReset(true)}>
                      <RotateCcw aria-hidden="true" /> Reset to default
                    </Button>
                  )}
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit min-w-0">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Preview with sample details</CardTitle>
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={onTest}
                disabled={sendTest.isPending || problems.length > 0}
                aria-busy={sendTest.isPending}
              >
                {sendTest.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                Send test to me
              </Button>
            )}
          </CardHeader>
          <CardContent className="grid gap-3" aria-live="polite">
            {problems.length > 0 && (
              <Alert variant="destructive">
                <AlertDescription>
                  <ul className="grid gap-1">
                    {problems.map((p) => (
                      <li key={`${p.field}-${p.message}`}>
                        {p.field === 'subject' ? 'Subject' : 'Text'}: {p.message}
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            {previewQuery.data ? (
              <div
                className="grid gap-2 rounded-md border bg-muted/30 p-3"
                aria-busy={previewQuery.isFetching}
              >
                <p className="text-sm">
                  <span className="text-muted-foreground">To:</span> {me?.email}
                </p>
                <p className="font-medium wrap-anywhere">{previewQuery.data.subject}</p>
                <pre className="font-sans text-sm whitespace-pre-wrap wrap-anywhere">
                  {previewQuery.data.body}
                </pre>
              </div>
            ) : previewQuery.isError ? (
              <ErrorState
                error={previewQuery.error}
                onRetry={() => previewQuery.refetch()}
                title="Could not show the preview"
              />
            ) : (
              <Skeleton className="h-48 w-full" />
            )}
            <p className="text-xs text-muted-foreground">
              A test email uses the sample details and your own name, with “[Test]” in front of the
              subject.
            </p>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={`Reset the ${lang} text?`}
        description={
          lang === 'en'
            ? 'The default text is used again for English (and for languages without their own text).'
            : 'Students who use this language get the English text again.'
        }
        confirmLabel="Reset to default"
        destructive
        pending={reset.isPending}
        onConfirm={async () => {
          try {
            await reset.mutateAsync(lang)
            clearDraft()
            toast.success('Text reset')
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
