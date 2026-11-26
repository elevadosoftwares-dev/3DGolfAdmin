import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useMe } from '@/auth/authContext'
import { FormField, SubmitButton } from '@/components/form'
import { TimeZonePicker } from '@/components/TimeZonePicker'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { handleFormError } from '@/lib/formErrors'
import { useLanguages, useUpdatePreferences } from './hooks'

const EMAIL_TOGGLES = [
  {
    name: 'emailCourseUpdates',
    label: 'Course updates',
    description: 'Course announcements and updates.',
  },
  {
    name: 'emailAssessmentReminders',
    label: 'Assessment reminders',
    description: 'Assessment and retake reminders.',
  },
  {
    name: 'emailCertificationNotices',
    label: 'Certification notices',
    description: 'Certificate and renewal notices.',
  },
]
const FIELDS = ['languageCode', 'timezone', ...EMAIL_TOGGLES.map((t) => t.name)]

/** @param {{ preferences: import('@/api/types').Preferences }} props */
function PreferencesForm({ preferences }) {
  const languages = useLanguages()
  const mutation = useUpdatePreferences()
  const {
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm({ defaultValues: preferences })

  const onSubmit = async (values) => {
    const changes = Object.fromEntries(
      FIELDS.filter((key) => values[key] !== preferences[key]).map((key) => [key, values[key]]),
    )
    if (Object.keys(changes).length === 0) return
    try {
      const updated = await mutation.mutateAsync(changes)
      reset(updated)
      toast.success('Preferences saved')
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: FIELDS,
        codeFields: { INVALID_LANGUAGE: 'languageCode', INVALID_TIMEZONE: 'timezone' },
      })
    }
  }

  const languageOptions = languages.data ?? []
  const hasCurrentLanguage = languageOptions.some((l) => l.code === preferences.languageCode)

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-xl gap-6">
      <FormField
        id="pref-language"
        label="Language"
        error={
          errors.languageCode?.message ??
          (languages.isError ? 'Could not load languages.' : undefined)
        }
      >
        <Controller
          control={control}
          name="languageCode"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={field.onChange}
              disabled={languages.isPending}
            >
              <SelectTrigger className="w-full" ref={field.ref} onBlur={field.onBlur}>
                <SelectValue placeholder={languages.isPending ? 'Loading…' : 'Choose a language'} />
              </SelectTrigger>
              <SelectContent>
                {!hasCurrentLanguage && preferences.languageCode && (
                  <SelectItem value={preferences.languageCode}>
                    {preferences.languageCode}
                  </SelectItem>
                )}
                {languageOptions.map((language) => (
                  <SelectItem key={language.code} value={language.code}>
                    {language.name}
                    {language.nativeName !== language.name ? ` (${language.nativeName})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </FormField>

      <FormField
        id="pref-timezone"
        label="Time zone"
        error={errors.timezone?.message}
        description="All dates in the admin panel are shown in this time zone."
      >
        <Controller
          control={control}
          name="timezone"
          render={({ field }) => <TimeZonePicker value={field.value} onChange={field.onChange} />}
        />
      </FormField>

      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-medium">Email notifications</legend>
        <p className="-mt-2 text-sm text-muted-foreground">
          Account and security emails (password, email changes) are always sent.
        </p>
        {EMAIL_TOGGLES.map(({ name, label, description }) => (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field }) => (
              <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
                <div className="grid gap-0.5">
                  <Label htmlFor={`pref-${name}`}>{label}</Label>
                  <span id={`pref-${name}-desc`} className="text-sm text-muted-foreground">
                    {description}
                  </span>
                </div>
                <Switch
                  id={`pref-${name}`}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  aria-describedby={`pref-${name}-desc`}
                />
              </div>
            )}
          />
        ))}
      </fieldset>

      <div>
        <SubmitButton pending={mutation.isPending} disabled={!isDirty}>
          Save preferences
        </SubmitButton>
      </div>
    </form>
  )
}

export function PreferencesTab() {
  const me = useMe()
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Preferences</h2>
        </CardTitle>
        <CardDescription>Language, time zone and email notifications.</CardDescription>
      </CardHeader>
      <CardContent>{me && <PreferencesForm preferences={me.preferences} />}</CardContent>
    </Card>
  )
}
