import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'
import { FormField, SubmitButton } from '@/components/form'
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
import { handleFormError } from '@/lib/formErrors'
import { CourseSelect } from './fields'
import { useCreateAssessment } from './hooks'

const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(200),
  courseId: z.string().min(1, 'Choose a course'),
})

/** @param {{ courseId?: string, onDone: () => void }} props */
function CreateForm({ courseId, onDone }) {
  const navigate = useNavigate()
  const mutation = useCreateAssessment()
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', courseId: courseId ?? '' },
  })

  const onSubmit = async (values) => {
    try {
      const created = await mutation.mutateAsync({
        courseId: values.courseId,
        title: values.title.trim(),
      })
      toast.success('Assessment created. Add questions, then publish it.')
      onDone()
      navigate(`/assessments/${created.id}?tab=questions`)
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['title', 'courseId'],
        codeFields: { COURSE_NOT_FOUND: 'courseId' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField id="assessment-title" label="Title" error={errors.title?.message}>
        <Input
          autoComplete="off"
          maxLength={200}
          placeholder="e.g. Grip check"
          {...register('title')}
        />
      </FormField>
      {!courseId && (
        <FormField id="assessment-course" label="Course" error={errors.courseId?.message}>
          <Controller
            control={control}
            name="courseId"
            render={({ field }) => <CourseSelect value={field.value} onChange={field.onChange} />}
          />
        </FormField>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Create assessment</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** @param {{ open: boolean, onOpenChange: (open: boolean) => void, courseId?: string }} props */
export function CreateAssessmentDialog({ open, onOpenChange, courseId }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New assessment</DialogTitle>
          <DialogDescription>
            Starts as a draft with default rules (pass mark 70%, untimed, unlimited attempts). You
            can change everything before publishing.
          </DialogDescription>
        </DialogHeader>
        {open && <CreateForm courseId={courseId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
