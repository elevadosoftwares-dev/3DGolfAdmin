import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import * as api from '@/api/endpoints/courses'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { emptyToNull, languageName } from '@/lib/content'
import { handleFormError, toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { AssetField } from '@/features/media/AssetField'
import {
  accessDaysSchema,
  MARKDOWN_HINT,
  markdownSchema,
  slugSchema,
  summarySchema,
  titleSchema,
  toNumberOrNull,
} from './CourseFormFields'
import { useCourseMutation } from './hooks'

const textSchema = z.object({
  title: titleSchema,
  summary: summarySchema,
  description: markdownSchema,
})

/**
 * @typedef {object} TabProps
 * @property {import('@/api/types').CourseDetail} course
 * @property {string} lang
 * @property {import('@/api/types').AdminLanguage[]} languages
 */

/** @param {TabProps & { canEdit: boolean }} props */
function CourseTextForm({ course, lang, languages, canEdit }) {
  const current = course.translations[lang]
  const save = useCourseMutation(course.id, (body) =>
    api.saveCourseTranslation(course.id, lang, body),
  )
  const removeLanguage = useCourseMutation(course.id, () =>
    api.removeCourseLanguage(course.id, lang),
  )
  const [confirmRemove, setConfirmRemove] = useState(false)
  const name = languageName(lang, languages)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(textSchema),
    defaultValues: {
      title: current?.title ?? '',
      summary: current?.summary ?? '',
      description: current?.description ?? '',
    },
  })

  const onSubmit = async (values) => {
    try {
      const updated = await save.mutateAsync({
        title: values.title,
        summary: emptyToNull(values.summary),
        description: values.description.trim() === '' ? null : values.description,
      })
      const saved = updated.translations[lang]
      reset({
        title: saved?.title ?? '',
        summary: saved?.summary ?? '',
        description: saved?.description ?? '',
      })
      toast.success(`${name} text saved to the draft`)
    } catch (error) {
      handleFormError(error, { setError, fields: ['title', 'summary', 'description'] })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Course text ({name})</h2>
        </CardTitle>
        <CardDescription>
          {current
            ? 'Title, summary and description students see in this language.'
            : `Not translated into ${name} yet. Saving adds ${name} to the course.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-2xl gap-4">
          <fieldset disabled={!canEdit} className="grid gap-4">
            <FormField id="course-text-title" label="Title" error={errors.title?.message}>
              <Input autoComplete="off" {...register('title')} />
            </FormField>
            <FormField
              id="course-text-summary"
              label="Summary"
              optional
              error={errors.summary?.message}
              description="One or two sentences for course cards."
            >
              <Textarea rows={2} maxLength={500} {...register('summary')} />
            </FormField>
            <FormField
              id="course-text-description"
              label="Description"
              optional
              error={errors.description?.message}
              description={MARKDOWN_HINT}
            >
              <Textarea rows={8} className="font-mono text-sm" {...register('description')} />
            </FormField>
          </fieldset>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <SubmitButton pending={save.isPending} disabled={!isDirty}>
                Save text
              </SubmitButton>
              {current && lang !== course.fallbackLanguageCode && (
                <Button type="button" variant="ghost" onClick={() => setConfirmRemove(true)}>
                  Remove {name}…
                </Button>
              )}
            </div>
          )}
        </form>
      </CardContent>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${name} from this course?`}
        description={`Deletes the ${name} course, module and lesson text from the draft. Published versions are not changed; unpublish ${name} separately if needed.`}
        confirmLabel={`Remove ${name}`}
        destructive
        pending={removeLanguage.isPending}
        onConfirm={async () => {
          try {
            await removeLanguage.mutateAsync()
            toast.success(`${name} removed from the draft`)
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
    </Card>
  )
}

const settingsSchema = z.object({
  slug: slugSchema,
  fallbackLanguageCode: z.string().min(1),
  accessDurationDays: accessDaysSchema,
})

/** @param {TabProps & { canEdit: boolean }} props */
function SettingsForm({ course, languages, canEdit }) {
  const save = useCourseMutation(course.id, (body) => api.updateCourse(course.id, body))
  const original = {
    slug: course.slug,
    fallbackLanguageCode: course.fallbackLanguageCode,
    accessDurationDays: course.accessDurationDays == null ? '' : String(course.accessDurationDays),
  }
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(settingsSchema), defaultValues: original })

  // Only languages with course text can be the fallback.
  const fallbackOptions = languages.filter((l) => course.translations[l.code])

  const onSubmit = async (values) => {
    const changes = {}
    if (values.slug !== original.slug) changes.slug = values.slug
    if (values.fallbackLanguageCode !== original.fallbackLanguageCode) {
      changes.fallbackLanguageCode = values.fallbackLanguageCode
    }
    if (values.accessDurationDays !== original.accessDurationDays) {
      changes.accessDurationDays = toNumberOrNull(values.accessDurationDays)
    }
    if (Object.keys(changes).length === 0) return toast.info('No changes to save')
    try {
      const updated = await save.mutateAsync(changes)
      reset({
        slug: updated.slug,
        fallbackLanguageCode: updated.fallbackLanguageCode,
        accessDurationDays:
          updated.accessDurationDays == null ? '' : String(updated.accessDurationDays),
      })
      toast.success('Settings saved')
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['slug', 'fallbackLanguageCode', 'accessDurationDays'],
        codeFields: {
          SLUG_TAKEN: 'slug',
          FALLBACK_NEEDS_TRANSLATION: 'fallbackLanguageCode',
          LANGUAGE_NOT_AVAILABLE: 'fallbackLanguageCode',
        },
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Settings</h2>
        </CardTitle>
        <CardDescription>
          Shared by every language. Changes apply on the next publish.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-2xl gap-4">
          <fieldset disabled={!canEdit} className="grid gap-4">
            <FormField
              id="course-slug-edit"
              label="URL name"
              error={errors.slug?.message}
              description="Changing it breaks existing links to the course."
            >
              <Input autoComplete="off" {...register('slug')} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Controller
                  control={control}
                  name="fallbackLanguageCode"
                  render={({ field }) => (
                    <LanguageSelect
                      id="course-fallback"
                      label="Fallback language"
                      value={field.value}
                      onChange={field.onChange}
                      languages={fallbackOptions}
                    />
                  )}
                />
                <p className="text-sm text-muted-foreground">
                  Untranslated modules and lessons show this language’s published content.
                </p>
                {errors.fallbackLanguageCode && (
                  <p className="text-sm font-medium text-destructive">
                    {errors.fallbackLanguageCode.message}
                  </p>
                )}
              </div>
              <FormField
                id="course-access-edit"
                label="Access (days)"
                optional
                error={errors.accessDurationDays?.message}
                description="Empty means no expiry."
              >
                <Input inputMode="numeric" autoComplete="off" {...register('accessDurationDays')} />
              </FormField>
            </div>
          </fieldset>
          {canEdit && (
            <div>
              <SubmitButton pending={save.isPending} disabled={!isDirty}>
                Save settings
              </SubmitButton>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}

/** @param {{ course: import('@/api/types').CourseDetail, canEdit: boolean }} props */
function CoverImage({ course, canEdit }) {
  const save = useCourseMutation(course.id, (coverImageId) =>
    api.updateCourse(course.id, { coverImageId }),
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Cover image</h2>
        </CardTitle>
        <CardDescription>Shown on course cards. Saved as soon as you choose it.</CardDescription>
      </CardHeader>
      <CardContent className="max-w-md">
        <AssetField
          id="course-cover"
          kind="image"
          preview
          disabled={!canEdit || save.isPending}
          value={course.coverImage}
          onChange={async (asset) => {
            try {
              await save.mutateAsync(asset?.id ?? null)
              toast.success(asset ? 'Cover image saved' : 'Cover image removed')
            } catch (error) {
              toastApiError(error)
            }
          }}
        />
      </CardContent>
    </Card>
  )
}

/** @param {TabProps} props */
export function CourseDetailsTab(props) {
  const canEdit = usePermission(Permissions.COURSES_MANAGE)
  return (
    <div className="grid gap-6">
      {/* Remount when the language changes so the form shows that language. */}
      <CourseTextForm key={props.lang} {...props} canEdit={canEdit} />
      <SettingsForm
        key={`${props.course.slug}|${props.course.fallbackLanguageCode}|${props.course.accessDurationDays}`}
        {...props}
        canEdit={canEdit}
      />
      <CoverImage course={props.course} canEdit={canEdit} />
    </div>
  )
}
