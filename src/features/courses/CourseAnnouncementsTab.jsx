import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Megaphone, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { Pagination } from '@/components/Pagination'
import { EmptyState, ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { mapApiError, toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { TranslatedLanguages } from '@/components/TranslateDialog'
import { usePlatformLanguages } from '@/features/pages/usePlatformLanguages'
import {
  useAnnouncements,
  useCreateAnnouncement,
  useDeleteAnnouncement,
} from '@/features/notifications/hooks'

const AUDIENCE = {
  active: 'Students with access now',
  all: 'Everyone enrolled, including expired access',
}

/** @param {{ courseId: string, published: boolean }} props */
function PostForm({ courseId, published }) {
  const create = useCreateAnnouncement(courseId)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState(/** @type {'active' | 'all'} */ ('active'))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  // Optional versions in the other languages: students get the one for their language.
  const { languages, defaultCode } = usePlatformLanguages()
  const otherLanguages = languages.filter((l) => l.code !== defaultCode)
  const [translated, setTranslated] = useState(
    /** @type {Record<string, { title: string, body: string }>} */ ({}),
  )
  const setText = (code, field, value) =>
    setTranslated((t) => ({ ...t, [code]: { title: '', body: '', ...t[code], [field]: value } }))

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!title.trim()) next.title = 'Enter a title'
    if (!body.trim()) next.body = 'Write the announcement'
    const translations = {}
    for (const [code, t] of Object.entries(translated)) {
      const tt = { title: t.title.trim(), body: t.body.trim() }
      if (!tt.title && !tt.body) continue
      if (!tt.title) next[`title-${code}`] = 'Enter a title, or leave both empty'
      if (!tt.body) next[`body-${code}`] = 'Write the message, or leave both empty'
      translations[code] = tt
    }
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      const a = await create.mutateAsync({
        title: title.trim(),
        body: body.trim(),
        audience,
        translations,
      })
      toast.success(
        a.recipientCount
          ? `Posted and emailed to ${a.recipientCount} student${a.recipientCount === 1 ? '' : 's'}`
          : 'Posted. No students to email yet.',
      )
      setTitle('')
      setBody('')
      setTranslated({})
    } catch (err) {
      const { fieldErrors, formMessage } = mapApiError(err, {
        fields: ['title', 'body', 'audience'],
      })
      setErrors(Object.fromEntries(fieldErrors.map((f) => [f.field, f.message])))
      if (formMessage) toastApiError(err)
    }
  }

  if (!published) {
    return (
      <Alert>
        <AlertDescription>
          Publish the course before posting announcements to its students.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New announcement</CardTitle>
        <CardDescription>
          Students see it on the course page and get it by email, unless they turned off course
          updates.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <FormField id="announcement-title" label="Title" error={errors.title}>
            <Input
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. New putting drills"
            />
          </FormField>
          <FormField
            id="announcement-body"
            label="Message"
            error={errors.body}
            description="Plain text."
          >
            <Textarea
              rows={5}
              value={body}
              maxLength={10000}
              onChange={(e) => setBody(e.target.value)}
            />
          </FormField>
          {otherLanguages.map((l) => (
            <fieldset key={l.code} className="grid gap-3 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">
                In {l.name} <span className="font-normal text-muted-foreground">(optional)</span>
              </legend>
              <p className="text-sm text-muted-foreground">
                Students who use {l.name} get this version. Leave empty to send them the text above.
              </p>
              <FormField
                id={`announcement-title-${l.code}`}
                label={`Title (${l.name})`}
                error={errors[`title-${l.code}`]}
              >
                <Input
                  lang={l.code}
                  value={translated[l.code]?.title ?? ''}
                  maxLength={200}
                  onChange={(e) => setText(l.code, 'title', e.target.value)}
                />
              </FormField>
              <FormField
                id={`announcement-body-${l.code}`}
                label={`Message (${l.name})`}
                error={errors[`body-${l.code}`]}
              >
                <Textarea
                  lang={l.code}
                  rows={4}
                  value={translated[l.code]?.body ?? ''}
                  maxLength={10000}
                  onChange={(e) => setText(l.code, 'body', e.target.value)}
                />
              </FormField>
            </fieldset>
          ))}
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Send to</legend>
            {Object.entries(AUDIENCE).map(([value, label]) => (
              <div key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  id={`audience-${value}`}
                  name="audience"
                  value={value}
                  checked={audience === value}
                  onChange={() => setAudience(/** @type {'active' | 'all'} */ (value))}
                  className="size-4 accent-primary"
                />
                <Label htmlFor={`audience-${value}`} className="font-normal">
                  {label}
                </Label>
              </div>
            ))}
          </fieldset>
          <div>
            <SubmitButton pending={create.isPending}>
              <Megaphone aria-hidden="true" /> Post and email
            </SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

/** @param {{ emails: import('@/api/types').Announcement['emails'] }} props */
function EmailCounts({ emails }) {
  const parts = [
    emails.sent && `${emails.sent} sent`,
    emails.queued && `${emails.queued} waiting`,
    emails.failed && `${emails.failed} failed`,
    emails.skipped && `${emails.skipped} not sent (opted out)`,
  ].filter(Boolean)
  return <span>{parts.length ? parts.join(' · ') : 'No emails'}</span>
}

/**
 * Course editor tab: post announcements to the course's students and see how they went out.
 * @param {{ course: import('@/api/types').CourseDetail }} props
 */
export function CourseAnnouncementsTab({ course }) {
  const canReadLog = usePermission(Permissions.NOTIFICATIONS_READ)
  const [page, setPage] = useState(1)
  const { data, isPending, isError, error, refetch } = useAnnouncements(course.id, {
    page,
    pageSize: 10,
  })
  const remove = useDeleteAnnouncement(course.id)
  const [deleting, setDeleting] = useState(
    /** @type {import('@/api/types').Announcement | null} */ (null),
  )

  return (
    <div className="grid gap-6">
      <PostForm courseId={course.id} published={course.status === 'published'} />

      <section aria-labelledby="announcements-title" className="grid gap-3">
        <h2 id="announcements-title" className="text-lg font-semibold">
          Posted
        </h2>
        {isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : isError ? (
          <ErrorState
            error={error}
            onRetry={() => refetch()}
            title="Could not load announcements"
          />
        ) : data.data.length === 0 ? (
          <EmptyState
            title="No announcements yet"
            description="Announcements you post appear here."
          />
        ) : (
          <ul className="grid gap-3">
            {data.data.map((a) => (
              <li key={a.id} className="grid gap-2 rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="flex flex-wrap items-center gap-2 font-medium wrap-anywhere">
                    {a.title} <TranslatedLanguages translations={a.translations} />
                  </h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleting(a)}
                    aria-label={`Delete “${a.title}”`}
                  >
                    <Trash2 aria-hidden="true" /> Delete
                  </Button>
                </div>
                <p className="text-sm whitespace-pre-wrap wrap-anywhere">{a.body}</p>
                <p className="text-xs text-muted-foreground">
                  <FormattedDate value={a.createdAt} />
                  {a.createdBy?.name && ` by ${a.createdBy.name}`} · {AUDIENCE[a.audience]} ·{' '}
                  {a.recipientCount} recipient{a.recipientCount === 1 ? '' : 's'} ·{' '}
                  <EmailCounts emails={a.emails} />
                  {canReadLog && a.recipientCount > 0 && (
                    <>
                      {' · '}
                      <Link
                        to={`/emails?relatedType=announcement&relatedId=${a.id}`}
                        className="touch-target text-primary underline-offset-4 hover:underline"
                      >
                        See emails
                      </Link>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ul>
        )}
        <Pagination
          pagination={data?.pagination}
          onPageChange={setPage}
          itemLabel="announcements"
        />
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.title ?? ''}”?`}
        description="It disappears from the course page. Emails already sent can’t be taken back; any still waiting are cancelled."
        confirmLabel="Delete announcement"
        destructive
        pending={remove.isPending}
        onConfirm={async () => {
          try {
            await remove.mutateAsync(/** @type {any} */ (deleting).id)
            toast.success('Announcement deleted')
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </div>
  )
}
