import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  FileText,
  Film,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Type,
} from 'lucide-react'
import * as api from '@/api/endpoints/courses'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LanguageCode } from '@/components/contentBadges'
import { FormField, SubmitButton } from '@/components/form'
import { EmptyState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { contentCount, languageName, LESSON_TYPES, moveItem, pickTitle } from '@/lib/content'
import { handleFormError, toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import {
  MARKDOWN_HINT,
  markdownSchema,
  minutesSchema,
  titleSchema,
  toNumberOrNull,
} from './CourseFormFields'
import { useCourseMutation } from './hooks'
import { LessonEditorSheet } from './LessonEditorSheet'

const TYPE_ICONS = { video: Film, document: FileText, text: Type }

/**
 * What a lesson is missing in `lang`, for a warning icon. Publishing checks the same.
 * @param {import('@/api/types').CourseLesson} lesson
 * @param {string} lang
 */
function lessonProblem(lesson, lang) {
  const t = lesson.translations[lang]
  if (!t) return null
  if (lesson.type === 'video' && !t.video) return 'No video'
  if (lesson.type === 'document' && !t.document) return 'No PDF'
  if (lesson.type === 'text' && !t.body?.trim()) return 'No text'
  return null
}

const moduleSchema = z.object({ title: titleSchema, description: markdownSchema })

/**
 * Add a module, or edit a module's text in `lang`.
 * @param {{ course: import('@/api/types').CourseDetail, lang: string, langName: string, module?: import('@/api/types').CourseModule, onDone: () => void }} props
 */
function ModuleForm({ course, lang, langName, module, onDone }) {
  const current = module?.translations[lang]
  const mutation = useCourseMutation(course.id, (body) =>
    module
      ? api.saveModuleTranslation(course.id, module.id, lang, body)
      : api.createModule(course.id, { languageCode: lang, ...body }),
  )
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(moduleSchema),
    defaultValues: { title: current?.title ?? '', description: current?.description ?? '' },
  })

  const onSubmit = async (values) => {
    try {
      await mutation.mutateAsync({
        title: values.title,
        description: values.description.trim() === '' ? null : values.description,
      })
      toast.success(module ? 'Module saved' : 'Module added')
      onDone()
    } catch (error) {
      handleFormError(error, { setError, fields: ['title', 'description'] })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField id="module-title" label={`Title (${langName})`} error={errors.title?.message}>
        <Input autoComplete="off" {...register('title')} />
      </FormField>
      <FormField
        id="module-description"
        label={`Description (${langName})`}
        optional
        error={errors.description?.message}
        description={MARKDOWN_HINT}
      >
        <Textarea rows={4} {...register('description')} />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>{module ? 'Save' : 'Add module'}</SubmitButton>
      </DialogFooter>
    </form>
  )
}

const lessonSchema = z.object({
  type: z.enum(['video', 'document', 'text']),
  title: titleSchema,
  estimatedMinutes: minutesSchema,
})

/**
 * @param {{ course: import('@/api/types').CourseDetail, lang: string, langName: string, moduleId: string, onCreated: (lessonId: string) => void }} props
 */
function AddLessonForm({ course, lang, langName, moduleId, onCreated }) {
  const mutation = useCourseMutation(course.id, (body) =>
    api.createLesson(course.id, moduleId, body),
  )
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(lessonSchema),
    defaultValues: { type: 'video', title: '', estimatedMinutes: '' },
  })

  const onSubmit = async (values) => {
    try {
      const result = await mutation.mutateAsync({
        type: values.type,
        title: values.title,
        estimatedMinutes: toNumberOrNull(values.estimatedMinutes),
        languageCode: lang,
      })
      toast.success('Lesson added. Now add its content.')
      onCreated(result.id)
    } catch (error) {
      handleFormError(error, { setError, fields: ['type', 'title', 'estimatedMinutes'] })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="lesson-type" label="Type" error={errors.type?.message}>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="lesson-type" className="w-full">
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
          id="lesson-minutes"
          label="Length (minutes)"
          optional
          error={errors.estimatedMinutes?.message}
        >
          <Input inputMode="numeric" autoComplete="off" {...register('estimatedMinutes')} />
        </FormField>
      </div>
      <FormField id="lesson-title" label={`Title (${langName})`} error={errors.title?.message}>
        <Input autoComplete="off" {...register('title')} />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Add lesson</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Up/down buttons. Keyboard and screen-reader friendly alternative to drag and drop.
 * @param {{ label: string, index: number, count: number, onMove: (direction: -1 | 1) => void, disabled?: boolean }} props
 */
function MoveButtons({ label, index, count, onMove, disabled }) {
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${label} up`}
        disabled={disabled || index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${label} down`}
        disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown aria-hidden="true" />
      </Button>
    </>
  )
}

/** Title in the editing language, or the fallback marked with its language. */
function TranslatedTitle({ translations, lang, fallback, className }) {
  const picked = pickTitle(translations, lang, fallback)
  if (!picked) return <span className="italic text-muted-foreground">Untitled</span>
  return (
    <span className={className}>
      {picked.language === lang ? (
        picked.title
      ) : (
        <span className="text-muted-foreground">
          {picked.title}{' '}
          <span className="inline-flex flex-wrap items-center gap-1 text-xs">
            (not translated, shows <LanguageCode code={picked.language} muted />)
          </span>
        </span>
      )}
    </span>
  )
}

/**
 * @typedef {object} Dialogs
 * @property {(module?: import('@/api/types').CourseModule) => void} editModule
 * @property {(module: import('@/api/types').CourseModule) => void} deleteModule
 * @property {(moduleId: string) => void} addLesson
 * @property {(lessonId: string) => void} openLesson
 * @property {(lesson: import('@/api/types').CourseLesson) => void} deleteLesson
 */

/**
 * @param {{ course: import('@/api/types').CourseDetail, module: import('@/api/types').CourseModule, index: number, lang: string, canEdit: boolean, dialogs: Dialogs }} props
 */
function ModuleCard({ course, module, index, lang, canEdit, dialogs }) {
  const reorderModules = useCourseMutation(course.id, (ids) => api.reorderModules(course.id, ids))
  const reorderLessons = useCourseMutation(course.id, (ids) =>
    api.reorderLessons(course.id, module.id, ids),
  )
  const busy = reorderModules.isPending || reorderLessons.isPending
  const label = `module ${index + 1}`

  const move = async (mutation, list, i, direction) => {
    const next = moveItem(list, i, direction)
    if (!next) return
    try {
      await mutation.mutateAsync(next.map((item) => item.id))
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-wrap items-center gap-2 border-b px-4 py-3 [.border-b]:pb-3">
        <h3 className="min-w-0 flex-1 font-medium wrap-anywhere">
          <span className="text-muted-foreground">Module {index + 1}:</span>{' '}
          <TranslatedTitle
            translations={module.translations}
            lang={lang}
            fallback={course.fallbackLanguageCode}
          />
        </h3>
        {canEdit && (
          <div className="flex items-center">
            <MoveButtons
              label={label}
              index={index}
              count={course.modules.length}
              disabled={busy}
              onMove={(d) => move(reorderModules, course.modules, index, d)}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${label}`}>
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => dialogs.editModule(module)}>
                  <Pencil aria-hidden="true" />
                  {module.translations[lang] ? 'Edit text' : 'Translate'}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => dialogs.addLesson(module.id)}>
                  <Plus aria-hidden="true" /> Add lesson
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => dialogs.deleteModule(module)}
                >
                  <Trash2 aria-hidden="true" /> Delete module
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </CardHeader>
      <CardContent className="px-0">
        {module.lessons.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">No lessons in this module yet.</p>
        ) : (
          <ol className="divide-y" aria-label={`Lessons in ${label}`}>
            {module.lessons.map((lesson, li) => {
              const Icon = TYPE_ICONS[lesson.type]
              const problem = lessonProblem(lesson, lang)
              const lessonLabel = `lesson ${index + 1}.${li + 1}`
              return (
                <li key={lesson.id} className="flex items-center gap-2 px-4 py-2.5">
                  <Icon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-label={LESSON_TYPES[lesson.type]}
                  />
                  <button
                    type="button"
                    onClick={() => dialogs.openLesson(lesson.id)}
                    className="grid min-w-0 flex-1 rounded text-left text-sm hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span className="wrap-anywhere">
                      <span className="text-muted-foreground">
                        {index + 1}.{li + 1}
                      </span>{' '}
                      <TranslatedTitle
                        translations={lesson.translations}
                        lang={lang}
                        fallback={course.fallbackLanguageCode}
                      />
                    </span>
                    <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      {LESSON_TYPES[lesson.type]}
                      {lesson.estimatedMinutes ? ` · ${lesson.estimatedMinutes} min` : ''}
                      {lesson.isPreview && <span className="text-primary">Free preview</span>}
                      {problem && (
                        <span className="inline-flex items-center gap-1 text-warning">
                          <AlertTriangle className="size-3" aria-hidden="true" /> {problem}
                        </span>
                      )}
                    </span>
                  </button>
                  {canEdit && (
                    <div className="flex shrink-0 items-center">
                      <MoveButtons
                        label={lessonLabel}
                        index={li}
                        count={module.lessons.length}
                        disabled={busy}
                        onMove={(d) => move(reorderLessons, module.lessons, li, d)}
                      />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${lessonLabel}`}
                        onClick={() => dialogs.deleteLesson(lesson)}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        )}
        {canEdit && (
          <div className="border-t px-4 py-2">
            <Button variant="ghost" size="sm" onClick={() => dialogs.addLesson(module.id)}>
              <Plus aria-hidden="true" /> Add lesson
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Modules and lessons, shown in the editing language.
 * @param {import('./CourseDetailsTab').TabProps} props
 */
export function CourseContentTab({ course, lang, languages }) {
  const canEdit = usePermission(Permissions.COURSES_MANAGE)
  const langName = languageName(lang, languages)
  const [moduleDialog, setModuleDialog] = useState(
    /** @type {null | { module?: import('@/api/types').CourseModule }} */ (null),
  )
  const [addLessonTo, setAddLessonTo] = useState(/** @type {string | null} */ (null))
  const [openLessonId, setOpenLessonId] = useState(/** @type {string | null} */ (null))
  const [deleting, setDeleting] = useState(
    /** @type {null | { kind: 'module', item: import('@/api/types').CourseModule } | { kind: 'lesson', item: import('@/api/types').CourseLesson }} */ (
      null
    ),
  )
  const removal = useCourseMutation(course.id, (target) =>
    target.kind === 'module'
      ? api.deleteModule(course.id, target.item.id)
      : api.deleteLesson(course.id, target.item.id),
  )

  /** @type {Dialogs} */
  const dialogs = {
    editModule: (module) => setModuleDialog({ module }),
    deleteModule: (item) => setDeleting({ kind: 'module', item }),
    addLesson: setAddLessonTo,
    openLesson: setOpenLessonId,
    deleteLesson: (item) => setDeleting({ kind: 'lesson', item }),
  }

  const totalMinutes = course.modules
    .flatMap((m) => m.lessons)
    .reduce((sum, l) => sum + (l.estimatedMinutes ?? 0), 0)
  const lessonCount = course.modules.reduce((n, m) => n + m.lessons.length, 0)

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-[1_1_16rem] text-sm text-muted-foreground">
          {contentCount(course.modules.length, lessonCount)}
          {totalMinutes > 0 && ` · about ${totalMinutes} min`}. Order and lesson types are shared by
          all languages.
        </p>
        {canEdit && course.modules.length > 0 && (
          <Button variant="outline" onClick={() => setModuleDialog({})}>
            <Plus aria-hidden="true" /> Add module
          </Button>
        )}
      </div>

      {course.modules.length === 0 ? (
        <Card>
          <EmptyState
            title="No modules yet"
            description="Courses are made of modules, and modules of lessons."
          >
            {canEdit && (
              <Button className="mt-2" onClick={() => setModuleDialog({})}>
                <Plus aria-hidden="true" /> Add the first module
              </Button>
            )}
          </EmptyState>
        </Card>
      ) : (
        <ol className="grid gap-4" aria-label="Modules">
          {course.modules.map((module, index) => (
            <li key={module.id}>
              <ModuleCard
                course={course}
                module={module}
                index={index}
                lang={lang}
                canEdit={canEdit}
                dialogs={dialogs}
              />
            </li>
          ))}
        </ol>
      )}

      <Dialog open={Boolean(moduleDialog)} onOpenChange={(open) => !open && setModuleDialog(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {moduleDialog?.module ? `Module text (${langName})` : 'Add module'}
            </DialogTitle>
            <DialogDescription>
              {moduleDialog?.module
                ? 'Saved to the draft. Students see it after the next publish.'
                : `The title is saved in ${langName}. Translate it by switching the editing language.`}
            </DialogDescription>
          </DialogHeader>
          {moduleDialog && (
            <ModuleForm
              course={course}
              lang={lang}
              langName={langName}
              module={moduleDialog.module}
              onDone={() => setModuleDialog(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(addLessonTo)} onOpenChange={(open) => !open && setAddLessonTo(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add lesson</DialogTitle>
            <DialogDescription>
              Add the video, PDF or text in the next step. The type is the same in every language.
            </DialogDescription>
          </DialogHeader>
          {addLessonTo && (
            <AddLessonForm
              course={course}
              lang={lang}
              langName={langName}
              moduleId={addLessonTo}
              onCreated={(lessonId) => {
                setAddLessonTo(null)
                setOpenLessonId(lessonId)
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <LessonEditorSheet
        course={course}
        lessonId={openLessonId}
        lang={lang}
        languages={languages}
        onOpenChange={(open) => !open && setOpenLessonId(null)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting?.kind === 'module' ? 'Delete this module?' : 'Delete this lesson?'}
        description={
          deleting?.kind === 'module'
            ? `The module and its ${deleting.item.lessons.length} lesson(s) are removed from the draft in every language. Published versions are not changed.`
            : 'The lesson is removed from the draft in every language. Published versions are not changed.'
        }
        confirmLabel="Delete"
        destructive
        pending={removal.isPending}
        onConfirm={async () => {
          try {
            await removal.mutateAsync(deleting)
            toast.success(deleting.kind === 'module' ? 'Module deleted' : 'Lesson deleted')
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
    </div>
  )
}
