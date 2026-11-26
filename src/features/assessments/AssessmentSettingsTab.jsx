import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { usePermission } from '@/auth/usePermission'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  formToSettings,
  settingsSchema,
  settingsToForm,
  SETTINGS_FIELD_ALIASES,
  VISIBILITY,
  VISIBILITY_OPTIONS,
} from '@/lib/assessments'
import { pickTitle } from '@/lib/content'
import { handleFormError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useCourse } from '@/features/courses/hooks'
import { useAssessmentMutations } from './hooks'

const CURRENCIES = (import.meta.env.VITE_SUPPORTED_CURRENCIES || 'GBP,USD,EUR')
  .split(',')
  .map((c) => c.trim().toUpperCase())
  .filter(Boolean)
const END = '__end__'
const FIELDS = Object.keys(settingsToForm())

/** A labelled switch row. */
function SwitchField({ control, name, id, label, description, disabled }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-start justify-between gap-4">
          <div className="grid gap-0.5">
            <label htmlFor={id} className="text-sm font-medium">
              {label}
            </label>
            {description && (
              <p id={`${id}-description`} className="text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <Switch
            id={id}
            checked={field.value}
            onCheckedChange={field.onChange}
            disabled={disabled}
            aria-describedby={description ? `${id}-description` : undefined}
          />
        </div>
      )}
    />
  )
}

/**
 * Modules of the course, for "show after this module".
 * @param {{ courseId: string, value: string, onChange: (v: string) => void, current: import('@/api/types').Assessment['module'], disabled?: boolean }} props
 */
function ModuleSelect({ courseId, value, onChange, current, disabled, ...aria }) {
  const { data: course } = useCourse(courseId)
  const modules = course
    ? course.modules.map((m, i) => ({
        id: m.id,
        title: `${i + 1}. ${pickTitle(m.translations, course.fallbackLanguageCode, course.fallbackLanguageCode)?.title ?? 'Untitled module'}`,
      }))
    : current
      ? [{ id: current.id, title: current.title ?? 'Module' }]
      : []
  return (
    <Select
      value={value || END}
      onValueChange={(v) => onChange(v === END ? '' : v)}
      disabled={disabled}
    >
      <SelectTrigger className="w-full" {...aria}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={END}>End of the course</SelectItem>
        {modules.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            After {m.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** @param {{ assessment: import('@/api/types').AssessmentDetail }} props */
export function AssessmentSettingsTab({ assessment }) {
  const canManage = usePermission(Permissions.ASSESSMENTS_MANAGE)
  const readOnly = !canManage || assessment.status === 'archived'
  const { update } = useAssessmentMutations(assessment.id)
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    values: settingsToForm(assessment, CURRENCIES[0]),
    resetOptions: { keepDirtyValues: true },
  })

  const onSubmit = async (values) => {
    try {
      const saved = await update.mutateAsync(formToSettings(values))
      reset(settingsToForm(saved, CURRENCIES[0]))
      toast.success('Settings saved')
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: FIELDS,
        fieldAliases: SETTINGS_FIELD_ALIASES,
        codeFields: { NOT_ENOUGH_QUESTIONS: 'questionsPerAttempt', MODULE_NOT_FOUND: 'moduleId' },
      })
    }
  }

  const numberField = (name, label, description, suffix) => (
    <FormField
      id={`setting-${name}`}
      label={label}
      error={errors[name]?.message}
      description={description}
    >
      <Input inputMode="numeric" autoComplete="off" placeholder={suffix} {...register(name)} />
    </FormField>
  )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      {assessment.status === 'published' && !readOnly && (
        <Alert>
          <AlertDescription>
            This assessment is live. Changes apply to attempts started from now on; attempts already
            started keep the pass mark and result visibility they started with.
          </AlertDescription>
        </Alert>
      )}
      <fieldset disabled={readOnly} className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basics</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FormField id="setting-title" label="Title" error={errors.title?.message}>
              <Input maxLength={200} autoComplete="off" {...register('title')} />
            </FormField>
            <FormField
              id="setting-instructions"
              label="Instructions"
              optional
              error={errors.instructions?.message}
              description="Shown before the student starts. Markdown is supported."
            >
              <Textarea rows={4} {...register('instructions')} />
            </FormField>
            <FormField
              id="setting-moduleId"
              label="Place in course"
              error={errors.moduleId?.message}
            >
              <Controller
                control={control}
                name="moduleId"
                render={({ field }) => (
                  <ModuleSelect
                    courseId={assessment.course.id}
                    current={assessment.module}
                    value={field.value}
                    onChange={field.onChange}
                    disabled={readOnly}
                  />
                )}
              />
            </FormField>
            <FormField
              id="setting-unlockRule"
              label="Opens"
              description="After the lessons: every lesson of that module (or of the whole course, if placed at the end) must be complete."
            >
              <Controller
                control={control}
                name="unlockRule"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                    <SelectTrigger id="setting-unlockRule" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="always">Any time</SelectItem>
                      <SelectItem value="after_lessons">After the lessons are complete</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <SwitchField
              control={control}
              name="isRequired"
              id="setting-isRequired"
              label="Required to complete the course"
              description="Required assessments must be passed for the certificate."
              disabled={readOnly}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Scoring and results</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {numberField('passingScore', 'Pass mark (%)', '0 to 100.')}
            <Controller
              control={control}
              name="resultVisibility"
              render={({ field }) => (
                <FormField
                  id="setting-resultVisibility"
                  label="After grading, students see"
                  description={VISIBILITY[field.value]?.hint}
                >
                  <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                    <SelectTrigger id="setting-resultVisibility" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VISIBILITY_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attempts and timing</CardTitle>
            <CardDescription>Leave a number empty for no limit.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              {numberField(
                'timeLimitMinutes',
                'Time limit (minutes)',
                'The server keeps time.',
                'Untimed',
              )}
              {numberField('maxAttempts', 'Attempts allowed', 'Including the first.', 'Unlimited')}
            </div>
            {numberField(
              'questionsPerAttempt',
              'Questions per attempt',
              `Draw this many at random from the ${assessment.questionCount} added.`,
              'All',
            )}
            <SwitchField
              control={control}
              name="shuffleQuestions"
              id="setting-shuffleQuestions"
              label="Shuffle questions"
              disabled={readOnly}
            />
            <SwitchField
              control={control}
              name="shuffleOptions"
              id="setting-shuffleOptions"
              label="Shuffle answer options"
              description="True/false keeps its order."
              disabled={readOnly}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Retakes</CardTitle>
            <CardDescription>
              A retake is any attempt after the first. Leave empty for no rule.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              {numberField(
                'retakeWaitHours',
                'Wait before a retake (hours)',
                'After each attempt.',
                'No wait',
              )}
              {numberField(
                'retakeWindowDays',
                'Retake period (days)',
                'Counted from the first failed attempt.',
                'No deadline',
              )}
            </div>
            <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
              <FormField
                id="setting-feeAmount"
                label="Retake fee"
                optional
                error={errors.feeAmount?.message}
                description="Payments arrive in a later phase. Until then, a fee blocks retakes unless you grant an override that waives it."
              >
                <Input
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Free"
                  {...register('feeAmount')}
                />
              </FormField>
              <FormField id="setting-feeCurrency" label="Currency">
                <Controller
                  control={control}
                  name="feeCurrency"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange} disabled={readOnly}>
                      <SelectTrigger id="setting-feeCurrency" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            </div>
          </CardContent>
        </Card>
      </fieldset>
      {!readOnly && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || update.isPending}
            onClick={() => reset()}
          >
            Discard changes
          </Button>
          <SubmitButton pending={update.isPending} disabled={!isDirty}>
            Save settings
          </SubmitButton>
        </div>
      )}
    </form>
  )
}
