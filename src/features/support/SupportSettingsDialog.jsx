import { useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle } from 'lucide-react'
import { FormField, SubmitButton } from '@/components/form'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Skeleton } from '@/components/ui/skeleton'
import { mapApiError } from '@/lib/formErrors'
import { responseTimeText } from '@/lib/support'
import { useSaveSupportSettings, useSupportSettings } from './hooks'

const FIELDS = ['contactEmail', 'contactPhone', 'hours', 'responseTimeHours', 'notifyEmail']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** @param {{ settings: import('@/api/endpoints/support').SupportSettings, onDone: () => void }} props */
function SettingsForm({ settings, onDone }) {
  const save = useSaveSupportSettings()
  const [draft, setDraft] = useState({
    contactEmail: settings.contactEmail ?? '',
    contactPhone: settings.contactPhone ?? '',
    hours: settings.hours ?? '',
    responseTimeHours: String(settings.responseTimeHours ?? 48),
    notifyEmail: settings.notifyEmail ?? '',
  })
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }))
  const hours = Number(draft.responseTimeHours)

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (draft.contactEmail.trim() && !EMAIL.test(draft.contactEmail.trim()))
      next.contactEmail = 'Enter a valid email address'
    if (draft.notifyEmail.trim() && !EMAIL.test(draft.notifyEmail.trim()))
      next.notifyEmail = 'Enter a valid email address'
    if (!Number.isInteger(hours) || hours < 1 || hours > 720)
      next.responseTimeHours = 'Enter a number of hours from 1 to 720'
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await save.mutateAsync({
        contactEmail: draft.contactEmail.trim() || null,
        contactPhone: draft.contactPhone.trim() || null,
        hours: draft.hours.trim() || null,
        responseTimeHours: hours,
        notifyEmail: draft.notifyEmail.trim() || null,
      })
      toast.success('Support settings saved')
      onDone()
    } catch (err) {
      const { fieldErrors, formMessage, error } = mapApiError(err, { fields: FIELDS })
      if (error.sessionEnded) return
      setErrors({
        ...Object.fromEntries(fieldErrors.map((f) => [f.field, f.message])),
        ...(formMessage ? { form: formMessage } : {}),
      })
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {errors.form && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errors.form}</AlertDescription>
        </Alert>
      )}
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-semibold">Shown to students on the Help page</legend>
        <FormField id="support-email" label="Support email" optional error={errors.contactEmail}>
          <Input
            type="email"
            autoComplete="off"
            value={draft.contactEmail}
            onChange={set('contactEmail')}
            placeholder="help@example.com"
          />
        </FormField>
        <FormField id="support-phone" label="Phone" optional error={errors.contactPhone}>
          <Input type="tel" value={draft.contactPhone} onChange={set('contactPhone')} />
        </FormField>
        <FormField
          id="support-hours"
          label="Opening hours"
          optional
          error={errors.hours}
          description="e.g. Monday to Friday, 9am–5pm UK time"
        >
          <Input maxLength={200} value={draft.hours} onChange={set('hours')} />
        </FormField>
        <FormField
          id="support-response"
          label="Usual reply time (hours)"
          error={errors.responseTimeHours}
          description={
            Number.isInteger(hours) && hours > 0
              ? `Students are told “we usually reply within ${responseTimeText(hours)}”.`
              : 'Quoted to students when they send a request.'
          }
        >
          <Input
            type="number"
            min={1}
            max={720}
            inputMode="numeric"
            value={draft.responseTimeHours}
            onChange={set('responseTimeHours')}
            className="w-32"
          />
        </FormField>
      </fieldset>
      <fieldset className="grid gap-4">
        <legend className="mb-1 text-sm font-semibold">Alerts for the team</legend>
        <FormField
          id="support-notify"
          label="Send new requests to"
          optional
          error={errors.notifyEmail}
          description="A shared inbox. Leave empty to email everyone who handles support. Replies to an assigned request go to that person."
        >
          <Input
            type="email"
            autoComplete="off"
            value={draft.notifyEmail}
            onChange={set('notifyEmail')}
          />
        </FormField>
      </fieldset>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={save.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={save.isPending}>Save</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** Contact details shown to students, reply time and where alerts go. */
export function SupportSettingsDialog({ open, onOpenChange }) {
  const { data, isPending, isError, error, refetch } = useSupportSettings()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Contact details & alerts</DialogTitle>
          <DialogDescription>
            How students can reach you, and who hears about new requests.
          </DialogDescription>
        </DialogHeader>
        {isError ? (
          <ErrorState error={error} onRetry={() => refetch()} title="Could not load settings" />
        ) : isPending ? (
          <div className="grid gap-3">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : (
          open && <SettingsForm settings={data} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}
