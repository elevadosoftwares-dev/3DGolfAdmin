import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { Button } from '@/components/ui/button'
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
import { Textarea } from '@/components/ui/textarea'
import { emptyToNull, slugify } from '@/lib/content'
import { handleFormError } from '@/lib/formErrors'
import { useAdminLanguages } from '@/features/languages/hooks'
import {
  accessDaysSchema,
  slugSchema,
  summarySchema,
  titleSchema,
  toNumberOrNull,
} from './CourseFormFields'
import { useCreateCourse } from './hooks'

const schema = z.object({
  title: titleSchema,
  slug: slugSchema,
  fallbackLanguageCode: z.string().min(1, 'Choose a language'),
  summary: summarySchema,
  accessDurationDays: accessDaysSchema,
})
const FIELDS = ['title', 'slug', 'fallbackLanguageCode', 'summary', 'accessDurationDays']

/** @param {{ onDone: () => void }} props */
function CreateCourseForm({ onDone }) {
  const navigate = useNavigate()
  const mutation = useCreateCourse()
  const { data: languages = [] } = useAdminLanguages()
  const defaultLanguage = languages.find((l) => l.isDefault)?.code ?? 'en'
  // Suggest the URL name from the title until the user edits it.
  const [slugEdited, setSlugEdited] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    values: {
      title: '',
      slug: '',
      fallbackLanguageCode: defaultLanguage,
      summary: '',
      accessDurationDays: '365',
    },
    resetOptions: { keepDirtyValues: true },
  })

  const onSubmit = async (values) => {
    try {
      const course = await mutation.mutateAsync({
        title: values.title,
        slug: values.slug,
        fallbackLanguageCode: values.fallbackLanguageCode,
        summary: emptyToNull(values.summary),
        accessDurationDays: toNumberOrNull(values.accessDurationDays),
      })
      toast.success('Course created')
      onDone()
      navigate(`/courses/${course.id}`)
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: FIELDS,
        codeFields: { SLUG_TAKEN: 'slug', LANGUAGE_NOT_AVAILABLE: 'fallbackLanguageCode' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField id="course-title" label="Title" error={errors.title?.message}>
        <Input
          autoComplete="off"
          {...register('title', {
            onChange: (event) => {
              if (!slugEdited) {
                setValue('slug', slugify(event.target.value), { shouldValidate: false })
              }
            },
          })}
        />
      </FormField>
      <FormField
        id="course-slug"
        label="URL name"
        error={errors.slug?.message}
        description="Used in links to the course, e.g. level-1-coaching."
      >
        <Input
          autoComplete="off"
          {...register('slug', {
            onChange: () => {
              setSlugEdited(true)
            },
          })}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Controller
            control={control}
            name="fallbackLanguageCode"
            render={({ field }) => (
              <LanguageSelect
                id="course-language"
                label="Main language"
                value={field.value}
                onChange={field.onChange}
                languages={languages}
              />
            )}
          />
          <p className="text-sm text-muted-foreground">
            The title is saved in this language. Untranslated parts fall back to it.
          </p>
          {errors.fallbackLanguageCode && (
            <p className="text-sm font-medium text-destructive">
              {errors.fallbackLanguageCode.message}
            </p>
          )}
        </div>
        <FormField
          id="course-access"
          label="Access (days)"
          optional
          error={errors.accessDurationDays?.message}
          description="How long students keep access. Empty means no expiry."
        >
          <Input inputMode="numeric" autoComplete="off" {...register('accessDurationDays')} />
        </FormField>
      </div>
      <FormField id="course-summary" label="Summary" optional error={errors.summary?.message}>
        <Textarea rows={3} maxLength={500} {...register('summary')} />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Create course</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** @param {{ open: boolean, onOpenChange: (open: boolean) => void }} props */
export function CreateCourseDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New course</DialogTitle>
          <DialogDescription>
            Starts as a draft. Students see it only after you publish it.
          </DialogDescription>
        </DialogHeader>
        {open && <CreateCourseForm onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
