import { useState } from 'react'
import { toast } from 'sonner'
import { usePermission } from '@/auth/usePermission'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { ErrorState } from '@/components/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { mapApiError, toastApiError } from '@/lib/formErrors'
import { describeDays, formatDays, parseDays } from '@/lib/notifications'
import { Permissions } from '@/lib/permissions'
import { useNotificationSettings, useSaveNotificationSettings } from './hooks'

const DAY_FIELDS = [
  ['courseExpiryDays', 'Course access ending', 'Days before a student’s access to a course ends.'],
  [
    'certificateExpiryDays',
    'Certificate expiring',
    'Days before a certificate expires. The email has a renewal link.',
  ],
  [
    'retakeDeadlineDays',
    'Retake deadline',
    'Days before the last day to retake a failed assessment.',
  ],
]

const toForm = (s) => ({
  courseExpiryDays: formatDays(s.courseExpiryDays),
  certificateExpiryDays: formatDays(s.certificateExpiryDays),
  retakeDeadlineDays: formatDays(s.retakeDeadlineDays),
  renewalUrl: s.renewalUrl ?? '',
  maxAttempts: String(s.maxAttempts),
})

/** When reminders go out, the certificate renewal link and how often failed emails are retried. */
export function ReminderSettingsCard() {
  const { data, isPending, isError, error, refetch } = useNotificationSettings()
  if (isError && !data)
    return (
      <ErrorState
        error={error}
        onRetry={() => refetch()}
        title="Could not load the reminder settings"
      />
    )
  if (isPending) return <Skeleton className="h-72 w-full" />
  // Keyed on the saved values so the form starts over from them after a save.
  return <SettingsForm key={JSON.stringify(toForm(data))} data={data} />
}

/** @param {{ data: import('@/api/types').NotificationSettings }} props */
function SettingsForm({ data }) {
  const canManage = usePermission(Permissions.NOTIFICATIONS_MANAGE)
  const save = useSaveNotificationSettings()
  const [form, setForm] = useState(() => toForm(data))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data))

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    const body = {}
    for (const [field] of DAY_FIELDS) {
      const parsed = parseDays(form[field])
      if ('error' in parsed) next[field] = parsed.error
      else body[field] = parsed.days
    }
    const url = form.renewalUrl.trim()
    if (url && !/^https?:\/\/\S+$/i.test(url))
      next.renewalUrl = 'Enter a full link starting with https://'
    const attempts = Number(form.maxAttempts)
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10)
      next.maxAttempts = 'Choose 1 to 10 tries'
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await save.mutateAsync({ ...body, renewalUrl: url || null, maxAttempts: attempts })
      toast.success('Reminder settings saved')
    } catch (err) {
      const { fieldErrors, formMessage } = mapApiError(err, {
        fields: [...DAY_FIELDS.map((d) => d[0]), 'renewalUrl', 'maxAttempts'],
      })
      setErrors(Object.fromEntries(fieldErrors.map((f) => [f.field, f.message])))
      if (formMessage) toastApiError(err)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Reminders</CardTitle>
        <CardDescription>
          Sent automatically, once per step. Leave a box empty to switch that reminder off. Last
          checked <FormattedDate value={data.remindersRanAt} fallback="not yet" />.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-3">
            <legend className="sr-only">Reminder timing</legend>
            {DAY_FIELDS.map(([field, label, help]) => {
              const parsed = parseDays(form[field])
              return (
                <FormField
                  key={field}
                  id={`settings-${field}`}
                  label={label}
                  error={errors[field]}
                  description={
                    <>
                      {help}{' '}
                      {'days' in parsed && (
                        <span className="font-medium text-foreground">
                          {describeDays(parsed.days)}.
                        </span>
                      )}
                    </>
                  }
                >
                  <Input
                    inputMode="numeric"
                    value={form[field]}
                    onChange={set(field)}
                    placeholder="e.g. 14, 3"
                  />
                </FormField>
              )
            })}
          </fieldset>
          <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <legend className="sr-only">Renewal and retries</legend>
            <FormField
              id="settings-renewalUrl"
              label="Certificate renewal link"
              optional
              error={errors.renewalUrl}
              description={
                <>
                  Where certificate expiry emails send students.{' '}
                  <code>{'{certificateNumber}'}</code> is replaced by the certificate ID. Empty: the
                  student app’s My courses page (
                  <span className="break-all">{data.defaultRenewalUrl}</span>), where students can
                  ask to renew.
                </>
              }
            >
              <Input
                type="url"
                value={form.renewalUrl}
                onChange={set('renewalUrl')}
                placeholder="https://"
              />
            </FormField>
            <FormField
              id="settings-maxAttempts"
              label="Tries per email"
              error={errors.maxAttempts}
              description="Before it is marked failed (1–10)."
            >
              <Input
                type="number"
                min={1}
                max={10}
                value={form.maxAttempts}
                onChange={set('maxAttempts')}
              />
            </FormField>
          </fieldset>
          {canManage && (
            <div>
              <SubmitButton pending={save.isPending} disabled={!dirty}>
                Save reminder settings
              </SubmitButton>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
