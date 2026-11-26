import { useState } from 'react'
import { toast } from 'sonner'
import { Eye, Rocket, UserRound } from 'lucide-react'
import { unpublishCourse } from '@/api/endpoints/courses'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PublishStateBadge } from '@/components/contentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { languageName } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useCourseMutation, useCoursePreview, useLiveCourse, usePublishCourse } from './hooks'
import { IssueList, SnapshotOutline } from './SnapshotOutline'

function SheetLoading() {
  return (
    <div className="grid gap-3" aria-busy="true">
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

/** Exactly what would be published for one language, with what blocks it. */
function PreviewSheet({ course, lang, languages, onOpenChange }) {
  const { data, isPending, isError, error, refetch } = useCoursePreview(course.id, lang)
  return (
    <Sheet open={Boolean(lang)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Preview: {lang && languageName(lang, languages)}</SheetTitle>
          <SheetDescription>
            What students would see if you published the current draft in this language.
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 px-4 pb-8">
          {isPending ? (
            <SheetLoading />
          ) : isError ? (
            <ErrorState
              error={error}
              onRetry={() => refetch()}
              title="Could not build the preview"
            />
          ) : (
            <>
              {data.canPublish && data.warnings.length === 0 && (
                <Alert>
                  <AlertDescription>Ready to publish. No problems found.</AlertDescription>
                </Alert>
              )}
              <IssueList errors={data.errors} warnings={data.warnings} />
              {data.snapshot && (
                <SnapshotOutline snapshot={data.snapshot} language={lang} showMedia />
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** The live version a student with this language preference gets (with fallback). */
function LiveSheet({ course, lang, languages, onOpenChange }) {
  const { data, isPending, isError, error, refetch } = useLiveCourse(course.id, lang)
  const notPublished = isError && toApiError(error).code === 'NOT_PUBLISHED'
  return (
    <Sheet open={Boolean(lang)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>As a student ({lang && languageName(lang, languages)})</SheetTitle>
          <SheetDescription>
            The published version a student with this language sees.
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 px-4 pb-8">
          {isPending ? (
            <SheetLoading />
          ) : notPublished ? (
            <p className="text-sm text-muted-foreground">Nothing is published yet.</p>
          ) : isError ? (
            <ErrorState
              error={error}
              onRetry={() => refetch()}
              title="Could not load the live view"
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Version {data.versionNumber} in {languageName(data.servedLanguage, languages)},
                published <FormattedDate value={data.publishedAt} />.
                {data.servedLanguage !== data.requestedLanguage &&
                  ` ${languageName(data.requestedLanguage, languages)} is not published, so the fallback language is shown.`}
              </p>
              <SnapshotOutline snapshot={data.snapshot} language={data.servedLanguage} showMedia />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/**
 * Choose languages and publish them together. All or nothing: if one language has errors,
 * nothing is published and the errors are listed per language.
 */
function PublishDialog({ course, languages, candidates, open, onOpenChange }) {
  const publish = usePublishCourse(course.id)
  const [selected, setSelected] = useState(() =>
    candidates.filter((c) => c.needsPublish).map((c) => c.code),
  )
  const [note, setNote] = useState('')
  const [blocked, setBlocked] = useState(/** @type {Record<string, any> | null} */ (null))
  const [message, setMessage] = useState('')

  const toggle = (code, checked) =>
    setSelected((s) => (checked ? [...s, code] : s.filter((c) => c !== code)))

  const onSubmit = async (event) => {
    event.preventDefault()
    setBlocked(null)
    setMessage('')
    if (selected.length === 0) return setMessage('Choose at least one language.')
    try {
      const result = await publish.mutateAsync({
        languages: selected,
        ...(note.trim() && { changeNote: note.trim() }),
      })
      const summary = result.versions
        .map((v) => `${v.languageCode.toUpperCase()} v${v.versionNumber}`)
        .join(', ')
      const warnings = result.versions.reduce((n, v) => n + v.warnings.length, 0)
      toast.success(`Published ${summary}`, {
        description: warnings
          ? `${warnings} part(s) are shown in the fallback language.`
          : undefined,
      })
      onOpenChange(false)
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.PUBLISH_BLOCKED && apiError.data) setBlocked(apiError.data)
      else setMessage(apiError.details[0]?.message ?? apiError.message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Publish course</DialogTitle>
          <DialogDescription>
            Each selected language becomes a new version that students see straight away. Earlier
            versions are kept.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Languages</legend>
            {candidates.map((c) => (
              <div key={c.code} className="flex items-center gap-2">
                <Checkbox
                  id={`publish-${c.code}`}
                  className="touch-target"
                  checked={selected.includes(c.code)}
                  onCheckedChange={(checked) => toggle(c.code, checked === true)}
                />
                <Label htmlFor={`publish-${c.code}`} className="font-normal">
                  {languageName(c.code, languages)}
                  <span className="text-muted-foreground">
                    {' '}
                    · {c.live ? `live v${c.live.versionNumber}` : 'not published'}
                    {c.live?.hasUnpublishedChanges && ', has changes'}
                  </span>
                </Label>
              </div>
            ))}
          </fieldset>
          <FormField
            id="publish-note"
            label="What changed"
            optional
            description="Kept with the version, e.g. “Fixed the grip video”."
          >
            <Textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormField>

          {blocked &&
            Object.entries(blocked).map(([code, problems]) => (
              <div key={code} className="grid gap-2">
                <p className="text-sm font-medium">{languageName(code, languages)}</p>
                <IssueList errors={problems.errors} />
              </div>
            ))}
          {blocked && (
            <p className="text-sm text-muted-foreground">
              Nothing was published. Fix these and try again.
            </p>
          )}
          {message && (
            <Alert variant="destructive">
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={publish.isPending}>
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton pending={publish.isPending} disabled={selected.length === 0}>
              Publish {selected.length > 0 ? `(${selected.length})` : ''}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** @param {import('./CourseDetailsTab').TabProps} props */
export function CoursePublishingTab({ course, languages }) {
  const canPublish = usePermission(Permissions.COURSES_PUBLISH)
  const [previewLang, setPreviewLang] = useState(/** @type {string | null} */ (null))
  const [liveLang, setLiveLang] = useState(/** @type {string | null} */ (null))
  const [publishOpen, setPublishOpen] = useState(false)
  const [unpublishing, setUnpublishing] = useState(/** @type {string | null} */ (null))
  const unpublish = useCourseMutation(course.id, (code) =>
    unpublishCourse(course.id, { languages: [code] }),
  )

  const live = Object.fromEntries(course.liveVersions.map((v) => [v.languageCode, v]))
  const codes = [...new Set([...Object.keys(course.translations), ...Object.keys(live)])].sort(
    (a, b) =>
      (b === course.fallbackLanguageCode) - (a === course.fallbackLanguageCode) ||
      a.localeCompare(b),
  )
  const candidates = codes
    .filter((code) => course.translations[code])
    .map((code) => ({
      code,
      live: live[code],
      needsPublish: !live[code] || live[code].hasUnpublishedChanges,
    }))
  const archived = course.status === 'archived'

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1.5">
            <CardTitle>
              <h2>Languages</h2>
            </CardTitle>
            <CardDescription>
              Students only see published versions. Untranslated parts use the{' '}
              {languageName(course.fallbackLanguageCode, languages)} version, so publish that first.
            </CardDescription>
          </div>
          {canPublish && (
            <Button
              onClick={() => setPublishOpen(true)}
              disabled={archived || candidates.length === 0}
              title={archived ? 'Restore the course before publishing' : undefined}
            >
              <Rocket aria-hidden="true" /> Publish…
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {archived && (
            <Alert className="mb-4">
              <AlertTitle>Archived</AlertTitle>
              <AlertDescription>Restore the course before publishing.</AlertDescription>
            </Alert>
          )}
          {codes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add the course text first (Details tab).
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {codes.map((code) => {
                const version = live[code]
                return (
                  <li key={code} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                    <div className="grid min-w-0 flex-[1_1_14rem] gap-1">
                      <span className="font-medium">
                        {languageName(code, languages)}
                        {code === course.fallbackLanguageCode && (
                          <span className="text-sm font-normal text-muted-foreground">
                            {' '}
                            · fallback
                          </span>
                        )}
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <PublishStateBadge
                          published={Boolean(version)}
                          changed={version?.hasUnpublishedChanges}
                        />
                        {version && (
                          <span>
                            v{version.versionNumber}, <FormattedDate value={version.publishedAt} />
                          </span>
                        )}
                        {!course.translations[code] && <span>No course text in the draft</span>}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {course.translations[code] && (
                        <Button variant="outline" size="sm" onClick={() => setPreviewLang(code)}>
                          <Eye aria-hidden="true" /> Preview
                        </Button>
                      )}
                      {version && (
                        <Button variant="outline" size="sm" onClick={() => setLiveLang(code)}>
                          <UserRound aria-hidden="true" /> As a student
                        </Button>
                      )}
                      {version && canPublish && (
                        <Button variant="ghost" size="sm" onClick={() => setUnpublishing(code)}>
                          Unpublish
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <PreviewSheet
        course={course}
        lang={previewLang}
        languages={languages}
        onOpenChange={(open) => !open && setPreviewLang(null)}
      />
      <LiveSheet
        course={course}
        lang={liveLang}
        languages={languages}
        onOpenChange={(open) => !open && setLiveLang(null)}
      />
      {publishOpen && (
        <PublishDialog
          course={course}
          languages={languages}
          candidates={candidates}
          open
          onOpenChange={setPublishOpen}
        />
      )}
      <ConfirmDialog
        open={Boolean(unpublishing)}
        onOpenChange={(open) => !open && setUnpublishing(null)}
        title={`Unpublish ${unpublishing ? languageName(unpublishing, languages) : ''}?`}
        description="Students with this language then get the fallback language. The versions are kept, and you can publish again at any time."
        confirmLabel="Unpublish"
        pending={unpublish.isPending}
        onConfirm={async () => {
          try {
            await unpublish.mutateAsync(unpublishing)
            toast.success('Unpublished')
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
    </div>
  )
}
