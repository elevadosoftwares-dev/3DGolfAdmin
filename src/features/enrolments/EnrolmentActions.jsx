import { useState } from 'react'
import { toast } from 'sonner'
import { CalendarPlus, RotateCcw, ShieldOff } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useTimeZone } from '@/auth/authContext'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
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
import { DATE_ONLY } from '@/lib/dates'
import { dateInZone, endOfDayISO, personName } from '@/lib/enrolments'
import { toastApiError } from '@/lib/formErrors'
import { ExpiryField } from './EnrolmentFields'
import { useEnrolmentActions } from './hooks'

const DAY_PRESETS = [30, 90, 180, 365]

/** @param {{ enrolment: import('@/api/types').Enrolment, mutation: any, onDone: () => void }} props */
function ExtendForm({ enrolment, mutation, onDone }) {
  const timeZone = useTimeZone()
  const hasExpiry = Boolean(enrolment.expiresAt)
  const choices = [
    ...(hasExpiry ? [{ value: 'days', label: 'Add days' }] : []),
    { value: 'date', label: 'Until a date' },
    { value: 'never', label: 'No expiry' },
  ]
  const [expiry, setExpiry] = useState({
    mode: hasExpiry ? 'days' : 'date',
    date: dateInZone(enrolment.expiresAt, timeZone),
  })
  const [days, setDays] = useState('30')
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const onSubmit = async (event) => {
    event.preventDefault()
    setError(null)
    let body
    if (expiry.mode === 'days') {
      const n = Number(days)
      if (!Number.isInteger(n) || n < 1 || n > 3650) return setError('Enter 1 to 3650 days')
      body = { days: n }
    } else if (expiry.mode === 'date') {
      if (!expiry.date) return setError('Choose the last day of access')
      body = { expiresAt: endOfDayISO(expiry.date, timeZone) }
    } else body = { expiresAt: null }

    try {
      await mutation.mutateAsync(body)
      toast.success('Access updated')
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === ErrorCodes.VALIDATION_ERROR)
        setError(apiError.details[0]?.message ?? apiError.message)
      else toastApiError(err)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <p className="text-sm">
        Current end:{' '}
        <strong>
          {hasExpiry ? (
            <FormattedDate value={enrolment.expiresAt} options={DATE_ONLY} />
          ) : (
            'never expires'
          )}
        </strong>
        {enrolment.status === 'expired' && ' (expired)'}
      </p>
      <ExpiryField
        idPrefix="extend-expiry"
        value={expiry}
        onChange={setExpiry}
        choices={choices}
        error={expiry.mode === 'days' ? undefined : (error ?? undefined)}
      />
      {expiry.mode === 'days' && (
        <FormField
          id="extend-days"
          label="Days to add"
          error={error ?? undefined}
          description={
            enrolment.status === 'expired'
              ? 'Counted from today, because access has already ended.'
              : 'Added to the current end date.'
          }
        >
          <Input
            inputMode="numeric"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="sm:w-40"
          />
        </FormField>
      )}
      {expiry.mode === 'days' && (
        <div className="flex flex-wrap gap-2" aria-label="Quick choices">
          {DAY_PRESETS.map((n) => (
            <Button
              key={n}
              type="button"
              size="sm"
              variant={days === String(n) ? 'secondary' : 'outline'}
              onClick={() => setDays(String(n))}
            >
              +{n} days
            </Button>
          ))}
        </div>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Save</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** @param {{ mutation: any, onDone: () => void }} props */
function RevokeForm({ mutation, onDone }) {
  const [reason, setReason] = useState('')
  const onSubmit = async (event) => {
    event.preventDefault()
    try {
      await mutation.mutateAsync(reason.trim() ? { reason: reason.trim() } : {})
      toast.success('Access revoked')
      onDone()
    } catch (err) {
      toastApiError(err)
    }
  }
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField
        id="revoke-reason"
        label="Reason"
        optional
        description="Only admins see this, e.g. refund issued."
      >
        <Textarea
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton variant="destructive" pending={mutation.isPending}>
          Revoke access
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Extend, revoke and restore buttons with their dialogs. Render only for `enrolments.manage`.
 * @param {{ enrolment: import('@/api/types').Enrolment, size?: 'sm' | 'default' }} props
 */
export function EnrolmentActions({ enrolment, size = 'default' }) {
  const actions = useEnrolmentActions(enrolment.id)
  const [dialog, setDialog] = useState(/** @type {'extend' | 'revoke' | 'restore' | null} */ (null))
  const close = () => setDialog(null)
  const name = personName(enrolment.student)
  const revoked = enrolment.status === 'revoked'

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {revoked ? (
          <Button variant="outline" size={size} onClick={() => setDialog('restore')}>
            <RotateCcw aria-hidden="true" /> Restore access
          </Button>
        ) : (
          <>
            <Button variant="outline" size={size} onClick={() => setDialog('extend')}>
              <CalendarPlus aria-hidden="true" /> Change expiry
            </Button>
            <Button variant="outline" size={size} onClick={() => setDialog('revoke')}>
              <ShieldOff aria-hidden="true" /> Revoke
            </Button>
          </>
        )}
      </div>

      <Dialog open={dialog === 'extend'} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change access end</DialogTitle>
            <DialogDescription>
              {name} · {enrolment.course.title ?? enrolment.course.slug}
            </DialogDescription>
          </DialogHeader>
          {dialog === 'extend' && (
            <ExtendForm enrolment={enrolment} mutation={actions.extend} onDone={close} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'revoke'} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Revoke access?</DialogTitle>
            <DialogDescription>
              {name} loses access to {enrolment.course.title ?? enrolment.course.slug} immediately.
              Their progress is kept, so you can restore access later.
            </DialogDescription>
          </DialogHeader>
          {dialog === 'revoke' && <RevokeForm mutation={actions.revoke} onDone={close} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={dialog === 'restore'}
        onOpenChange={(open) => !open && close()}
        title="Restore access?"
        description={
          <>
            {name} can use the course again with their progress.{' '}
            {enrolment.expiresAt ? (
              <>
                Access still ends <FormattedDate value={enrolment.expiresAt} options={DATE_ONLY} />;
                change it afterwards if needed.
              </>
            ) : (
              'Access does not expire.'
            )}
          </>
        }
        confirmLabel="Restore access"
        pending={actions.restore.isPending}
        onConfirm={async () => {
          try {
            await actions.restore.mutateAsync({})
            toast.success('Access restored')
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
