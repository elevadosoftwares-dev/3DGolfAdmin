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
import { Textarea } from '@/components/ui/textarea'
import { emptyToNull } from '@/lib/content'
import { handleFormError } from '@/lib/formErrors'
import { CourseSelect } from './fields'
import { useBankMutations, useCreateBank } from './hooks'

const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(200),
  description: z.string().max(1000),
  courseId: z.string(),
})
const FIELDS = ['title', 'description', 'courseId']

/**
 * Create a bank (no `bank`) or edit one.
 * @param {{ bank?: import('@/api/types').QuestionBank, onDone: () => void }} props
 */
function BankForm({ bank, onDone }) {
  const navigate = useNavigate()
  const create = useCreateBank()
  const { update } = useBankMutations(bank?.id ?? '')
  const mutation = bank ? update : create
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: bank?.title ?? '',
      description: bank?.description ?? '',
      courseId: bank?.course?.id ?? '',
    },
  })

  const onSubmit = async (values) => {
    const body = {
      title: values.title.trim(),
      description: emptyToNull(values.description),
      courseId: values.courseId || null,
    }
    try {
      const saved = await mutation.mutateAsync(body)
      toast.success(bank ? 'Question bank saved' : 'Question bank created')
      onDone()
      if (!bank) navigate(`/question-banks/${saved.id}`)
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: FIELDS,
        codeFields: { COURSE_NOT_FOUND: 'courseId' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField id="bank-title" label="Title" error={errors.title?.message}>
        <Input autoComplete="off" maxLength={200} {...register('title')} />
      </FormField>
      <FormField
        id="bank-description"
        label="Description"
        optional
        error={errors.description?.message}
      >
        <Textarea rows={3} maxLength={1000} {...register('description')} />
      </FormField>
      <FormField
        id="bank-course"
        label="Course"
        optional
        error={errors.courseId?.message}
        description="For grouping only. Any assessment can use these questions."
      >
        <Controller
          control={control}
          name="courseId"
          render={({ field }) => (
            <CourseSelect value={field.value} onChange={field.onChange} noneLabel="No course" />
          )}
        />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>{bank ? 'Save' : 'Create bank'}</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * @param {{ open: boolean, onOpenChange: (open: boolean) => void, bank?: import('@/api/types').QuestionBank }} props
 */
export function BankDialog({ open, onOpenChange, bank }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{bank ? 'Edit question bank' : 'New question bank'}</DialogTitle>
          <DialogDescription>
            A bank is a reusable set of questions. Assessments pick questions from any bank.
          </DialogDescription>
        </DialogHeader>
        {open && <BankForm bank={bank} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
