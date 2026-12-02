import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import * as api from '@/api/endpoints/courses'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { emptyToNull, languageName, LESSON_TYPES, moveItem, pickTitle } from '@/lib/content'
import { handleFormError, toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { AssetLabel } from '@/features/media/AssetPreview'
import { AssetField } from '@/features/media/AssetField'
import { MediaPicker } from '@/features/media/MediaPicker'
import {
  MARKDOWN_HINT,
  markdownSchema,
  minutesSchema,
  summarySchema,
  titleSchema,
  toNumberOrNull,
} from './CourseFormFields'
import { useCourseMutation } from './hooks'

/** @param {string} title */
function Section({ title, description, children }) {
  return (
    <section className="grid gap-3">
      <div>
        <h3 className="font-medium">{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

const settingsSchema = z.object({
  type: z.enum(['video', 'document', 'text']),
  estimatedMinutes: minutesSchema,
  moduleId: z.string().uuid(),
  isPreview: z.boolean(),
})

/**
 * Shared by all languages: type, length and module.
 * @param {{ course: import('@/api/types').CourseDetail, lesson: import('@/api/types').CourseLesson, moduleId: string, lang: string, canEdit: boolean }} props
 */
function LessonSettings({ course, lesson, moduleId, lang, canEdit }) {
  const save = useCourseMutation(course.id, (body) => api.updateLesson(course.id, lesson.id, body))
  const original = {
    type: lesson.type,
    estimatedMinutes: lesson.estimatedMinutes == null ? '' : String(lesson.estimatedMinutes),
    moduleId,
    isPreview: Boolean(lesson.isPreview),
  }
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(settingsSchema), defaultValues: original })

  const onSubmit = async (values) => {
    const changes = {}
    if (values.type !== original.type) changes.type = values.type
    if (values.estimatedMinutes !== original.estimatedMinutes) {
      changes.estimatedMinutes = toNumberOrNull(values.estimatedMinutes)
    }
    if (values.moduleId !== original.moduleId) changes.moduleId = values.moduleId
    if (values.isPreview !== original.isPreview) changes.isPreview = values.isPreview
    if (Object.keys(changes).length === 0) return
    try {
      await save.mutateAsync(changes)
      toast.success('Lesson settings saved')
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['type', 'estimatedMinutes', 'moduleId', 'isPreview'],
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="lesson-settings-type"
          label="Type"
          error={errors.type?.message}
          description="Changing it keeps the content of the other types."
        >
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={!canEdit}>
                <SelectTrigger id="lesson-settings-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(LESSON_TYPES).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        <FormField
          id="lesson-settings-minutes"
          label="Length (minutes)"
          optional
          error={errors.estimatedMinutes?.message}
        >
          <Input inputMode="numeric" autoComplete="off" {...register('estimatedMinutes')} />
        </FormField>
        <FormField
          id="lesson-settings-module"
          label="Module"
          error={errors.moduleId?.message}
          className="sm:col-span-2"
        >
          <Controller
            control={control}
            name="moduleId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={!canEdit}>
                <SelectTrigger id="lesson-settings-module" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {course.modules.map((m, i) => (
                    <SelectItem key={m.id} value={m.id}>
                      {i + 1}.{' '}
                      {pickTitle(m.translations, lang, course.fallbackLanguageCode)?.title ??
                        'Untitled'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
        <Controller
          control={control}
          name="isPreview"
          render={({ field }) => (
            <div className="flex items-start gap-2 sm:col-span-2">
              <Checkbox
                id="lesson-settings-preview"
                checked={field.value}
                onCheckedChange={(v) => field.onChange(v === true)}
                disabled={!canEdit}
                aria-describedby="lesson-settings-preview-desc"
                className="mt-0.5"
              />
              <div className="grid gap-0.5">
                <Label htmlFor="lesson-settings-preview">Free preview</Label>
                <span id="lesson-settings-preview-desc" className="text-sm text-muted-foreground">
                  Anyone can watch this lesson on the course page before buying. Takes effect when
                  the course is published again.
                </span>
              </div>
            </div>
          )}
        />
      </fieldset>
      {canEdit && (
        <div>
          <SubmitButton size="sm" pending={save.isPending} disabled={!isDirty}>
            Save settings
          </SubmitButton>
        </div>
      )}
    </form>
  )
}

const contentSchema = z.object({
  title: titleSchema,
  summary: summarySchema,
  body: markdownSchema,
  video: z.any(),
  document: z.any(),
})

/**
 * The lesson in one language: title, summary and its video, PDF or text.
 * @param {{ course: import('@/api/types').CourseDetail, lesson: import('@/api/types').CourseLesson, lang: string, langName: string, canEdit: boolean }} props
 */
function LessonContent({ course, lesson, lang, langName, canEdit }) {
  const current = lesson.translations[lang]
  const save = useCourseMutation(course.id, (body) =>
    api.saveLessonTranslation(course.id, lesson.id, lang, body),
  )
  const removal = useCourseMutation(course.id, () =>
    api.deleteLessonTranslation(course.id, lesson.id, lang),
  )
  const [confirmRemove, setConfirmRemove] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(contentSchema),
    defaultValues: {
      title: current?.title ?? '',
      summary: current?.summary ?? '',
      body: current?.body ?? '',
      video: current?.video ?? null,
      document: current?.document ?? null,
    },
  })

  const onSubmit = async (values) => {
    try {
      await save.mutateAsync({
        title: values.title,
        summary: emptyToNull(values.summary),
        body: values.body.trim() === '' ? null : values.body,
        videoId: values.video?.id ?? null,
        documentId: values.document?.id ?? null,
      })
      toast.success(`${langName} content saved to the draft`)
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['title', 'summary', 'body', 'video', 'document'],
        fieldAliases: { videoId: 'video', documentId: 'document' },
      })
    }
  }

  const fallback = lang !== course.fallbackLanguageCode && !current
  const otherLanguages = Object.keys(lesson.translations).filter((c) => c !== lang)

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      {fallback && (
        <Alert>
          <AlertDescription>
            Not translated into {langName}. Students see the{' '}
            {course.fallbackLanguageCode.toUpperCase()} version until you save this.
          </AlertDescription>
        </Alert>
      )}
      <fieldset disabled={!canEdit} className="grid gap-4">
        <FormField id="lesson-content-title" label="Title" error={errors.title?.message}>
          <Input autoComplete="off" {...register('title')} />
        </FormField>
        <FormField
          id="lesson-content-summary"
          label="Summary"
          optional
          error={errors.summary?.message}
        >
          <Textarea rows={2} maxLength={500} {...register('summary')} />
        </FormField>
        {lesson.type === 'video' && (
          <FormField
            id="lesson-content-video"
            label="Video"
            error={errors.video?.message}
            description="Required to publish."
          >
            <Controller
              control={control}
              name="video"
              render={({ field }) => (
                <AssetField
                  id="lesson-content-video"
                  kind="video"
                  preview
                  language={lang}
                  disabled={!canEdit}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </FormField>
        )}
        {lesson.type === 'document' && (
          <FormField
            id="lesson-content-document"
            label="PDF"
            error={errors.document?.message}
            description="Required to publish."
          >
            <Controller
              control={control}
              name="document"
              render={({ field }) => (
                <AssetField
                  id="lesson-content-document"
                  kind="document"
                  preview
                  language={lang}
                  disabled={!canEdit}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </FormField>
        )}
        <FormField
          id="lesson-content-body"
          label={lesson.type === 'text' ? 'Lesson text' : 'Notes under the lesson'}
          optional={lesson.type !== 'text'}
          error={errors.body?.message}
          description={MARKDOWN_HINT}
        >
          <Textarea
            rows={lesson.type === 'text' ? 12 : 4}
            className="font-mono text-sm"
            {...register('body')}
          />
        </FormField>
      </fieldset>
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <SubmitButton size="sm" pending={save.isPending} disabled={!isDirty}>
            Save {langName} content
          </SubmitButton>
          {current && otherLanguages.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmRemove(true)}>
              Remove {langName} content…
            </Button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove the ${langName} content of this lesson?`}
        description={`The lesson then uses the ${course.fallbackLanguageCode.toUpperCase()} content when ${langName} is published.`}
        confirmLabel="Remove"
        destructive
        pending={removal.isPending}
        onConfirm={async () => {
          try {
            await removal.mutateAsync()
            toast.success(`${langName} content removed`)
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
    </form>
  )
}

/**
 * Downloadable files under the lesson, per language.
 * @param {{ course: import('@/api/types').CourseDetail, lesson: import('@/api/types').CourseLesson, lang: string, canEdit: boolean }} props
 */
function LessonResources({ course, lesson, lang, canEdit }) {
  const saved = lesson.translations[lang]?.resources ?? []
  const save = useCourseMutation(course.id, (resources) =>
    api.setLessonResources(course.id, lesson.id, lang, resources),
  )
  const [rows, setRows] = useState(() =>
    saved.map((r) => ({ asset: r.asset, title: r.title, downloadable: r.downloadable })),
  )
  const [pickerOpen, setPickerOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const update = (next) => {
    setRows(next)
    setDirty(true)
  }
  const invalid = rows.some((r) => !r.title.trim())

  const onSave = async () => {
    try {
      await save.mutateAsync(
        rows.map((r) => ({
          assetId: r.asset.id,
          title: r.title.trim(),
          downloadable: r.downloadable,
        })),
      )
      setDirty(false)
      toast.success('Resources saved')
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <div className="grid gap-3">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No resources.</p>}
      <ul className="grid gap-3">
        {rows.map((row, i) => (
          <li key={`${row.asset.id}-${i}`} className="grid gap-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 text-sm">
                <AssetLabel asset={row.asset} detail={row.asset.originalName} />
              </div>
              {canEdit && (
                <div className="flex shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move resource ${i + 1} up`}
                    disabled={i === 0}
                    onClick={() => update(moveItem(rows, i, -1))}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Move resource ${i + 1} down`}
                    disabled={i === rows.length - 1}
                    onClick={() => update(moveItem(rows, i, 1))}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove resource ${i + 1}`}
                    onClick={() => update(rows.filter((_, j) => j !== i))}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
              <FormField
                id={`resource-title-${i}`}
                label="Title shown to students"
                error={row.title.trim() ? undefined : 'Enter a title'}
              >
                <Input
                  value={row.title}
                  maxLength={200}
                  disabled={!canEdit}
                  onChange={(e) =>
                    update(rows.map((r, j) => (j === i ? { ...r, title: e.target.value } : r)))
                  }
                />
              </FormField>
              <div className="flex items-center gap-2 pb-2">
                <Checkbox
                  id={`resource-download-${i}`}
                  className="touch-target"
                  checked={row.downloadable}
                  disabled={!canEdit}
                  onCheckedChange={(checked) =>
                    update(
                      rows.map((r, j) => (j === i ? { ...r, downloadable: checked === true } : r)),
                    )
                  }
                />
                <Label htmlFor={`resource-download-${i}`}>Downloadable</Label>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
            <Plus aria-hidden="true" /> Add resource
          </Button>
          <SubmitButton
            type="button"
            size="sm"
            pending={save.isPending}
            disabled={!dirty || invalid}
            onClick={onSave}
          >
            Save resources
          </SubmitButton>
        </div>
      )}
      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        kind="document"
        kinds={['document', 'image', 'video']}
        title="Add a resource"
        language={lang}
        onSelect={(asset) =>
          update([
            ...rows,
            {
              asset,
              title: asset.title || asset.originalName.replace(/\.[^.]+$/, ''),
              downloadable: true,
            },
          ])
        }
      />
    </div>
  )
}

/**
 * Subtitle tracks for the video, per lesson language.
 * @param {{ course: import('@/api/types').CourseDetail, lesson: import('@/api/types').CourseLesson, lang: string, languages: import('@/api/types').AdminLanguage[], canEdit: boolean }} props
 */
function LessonCaptions({ course, lesson, lang, languages, canEdit }) {
  const saved = lesson.translations[lang]?.captions ?? []
  const save = useCourseMutation(course.id, (captions) =>
    api.setLessonCaptions(course.id, lesson.id, lang, captions),
  )
  const [rows, setRows] = useState(() =>
    saved.map((c) => ({ languageCode: c.languageCode, asset: c.asset })),
  )
  const [dirty, setDirty] = useState(false)
  const update = (next) => {
    setRows(next)
    setDirty(true)
  }
  const used = rows.map((r) => r.languageCode)
  const free = languages.filter((l) => l.isActive && !used.includes(l.code))
  const incomplete = rows.some((r) => !r.asset)

  const onSave = async () => {
    try {
      await save.mutateAsync(
        rows.map((r) => ({ languageCode: r.languageCode, assetId: r.asset.id })),
      )
      setDirty(false)
      toast.success('Captions saved')
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <div className="grid gap-3">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No caption files.</p>}
      <ul className="grid gap-3">
        {rows.map((row, i) => (
          <li key={row.languageCode} className="grid gap-2 rounded-md border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {languageName(row.languageCode, languages)} captions
              </span>
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${languageName(row.languageCode, languages)} captions`}
                  onClick={() => update(rows.filter((_, j) => j !== i))}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </div>
            <AssetField
              id={`caption-${row.languageCode}`}
              kind="caption"
              language={row.languageCode}
              removable={false}
              disabled={!canEdit}
              value={row.asset}
              onChange={(asset) => update(rows.map((r, j) => (j === i ? { ...r, asset } : r)))}
            />
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="flex flex-wrap items-end gap-2">
          {free.length > 0 && (
            <Select
              value=""
              onValueChange={(code) => update([...rows, { languageCode: code, asset: null }])}
            >
              <SelectTrigger size="sm" className="w-48" aria-label="Add captions in a language">
                <SelectValue placeholder="Add captions in…" />
              </SelectTrigger>
              <SelectContent>
                {free.map((l) => (
                  <SelectItem key={l.code} value={l.code}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <SubmitButton
            type="button"
            size="sm"
            pending={save.isPending}
            disabled={!dirty || incomplete}
            onClick={onSave}
          >
            Save captions
          </SubmitButton>
        </div>
      )}
    </div>
  )
}

/**
 * Edit one lesson. Settings are shared by all languages; content, resources and captions
 * are saved for the editing language.
 * @param {{ course: import('@/api/types').CourseDetail, lessonId: string | null, lang: string, languages: import('@/api/types').AdminLanguage[], onOpenChange: (open: boolean) => void }} props
 */
export function LessonEditorSheet({ course, lessonId, lang, languages, onOpenChange }) {
  const canEdit = usePermission(Permissions.COURSES_MANAGE)
  const moduleIndex = course.modules.findIndex((m) => m.lessons.some((l) => l.id === lessonId))
  const module = course.modules[moduleIndex]
  const lessonIndex = module?.lessons.findIndex((l) => l.id === lessonId) ?? -1
  const lesson = module?.lessons[lessonIndex]
  const langName = languageName(lang, languages)
  const translation = lesson?.translations[lang]
  // Reset the per-language forms when the language or the saved data changes.
  const contentKey = `${lessonId}|${lang}|${translation?.updatedAt ?? 'new'}`

  return (
    <Sheet open={Boolean(lesson)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-2xl">
        {lesson && (
          <>
            <SheetHeader>
              <SheetTitle className="pr-8 wrap-anywhere">
                Lesson {moduleIndex + 1}.{lessonIndex + 1}:{' '}
                {pickTitle(lesson.translations, lang, course.fallbackLanguageCode)?.title ??
                  'Untitled'}
              </SheetTitle>
              <SheetDescription>
                {LESSON_TYPES[lesson.type]} lesson · editing {langName}. Changes go to the draft;
                publish to show them to students.
              </SheetDescription>
            </SheetHeader>
            <div className="grid gap-6 px-4 pb-8">
              <Section title="Settings" description="Shared by every language.">
                <LessonSettings
                  key={`${lesson.id}|${lesson.type}|${lesson.estimatedMinutes}|${lesson.isPreview}|${module.id}`}
                  course={course}
                  lesson={lesson}
                  moduleId={module.id}
                  lang={lang}
                  canEdit={canEdit}
                />
              </Section>
              <Separator />
              <Section title={`Content (${langName})`}>
                <LessonContent
                  key={contentKey}
                  course={course}
                  lesson={lesson}
                  lang={lang}
                  langName={langName}
                  canEdit={canEdit}
                />
              </Section>
              <Separator />
              <Section
                title={`Resources (${langName})`}
                description="Extra files under the lesson, such as checklists or drills."
              >
                {translation ? (
                  <LessonResources
                    key={`${contentKey}|${translation.resources.map((r) => r.id).join()}`}
                    course={course}
                    lesson={lesson}
                    lang={lang}
                    canEdit={canEdit}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Save the {langName} content first.
                  </p>
                )}
              </Section>
              {lesson.type === 'video' && (
                <>
                  <Separator />
                  <Section
                    title={`Captions (${langName} video)`}
                    description="WebVTT subtitle files for this language's video, one per caption language."
                  >
                    {translation ? (
                      <LessonCaptions
                        key={`${contentKey}|${translation.captions.map((c) => c.languageCode + c.asset.id).join()}`}
                        course={course}
                        lesson={lesson}
                        lang={lang}
                        languages={languages}
                        canEdit={canEdit}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Save the {langName} content first.
                      </p>
                    )}
                  </Section>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
