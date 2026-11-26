import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { certificatePdf } from '@/api/endpoints/certificates'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useTimeZone } from '@/auth/authContext'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MISSING_TEXT } from '@/lib/certificates'
import { DATE_ONLY, formatDate } from '@/lib/dates'
import { filenameFromDisposition, saveBlob } from '@/lib/download'
import { dateInZone, endOfDayISO, todayInZone } from '@/lib/enrolments'
import { toastApiError } from '@/lib/formErrors'
import { useIssueCertificate, useReissueCertificate, useRevokeCertificate } from './hooks'

/**
 * Downloads a certificate's PDF (watermarked when revoked or replaced).
 * @param {{ certificate: Pick<import('@/api/types').Certificate, 'id' | 'number'>, label?: string } & import('react').ComponentProps<typeof Button>} props
 */
export function CertificatePdfButton({ certificate, label = 'Download PDF', ...props }) {
  const [pending, setPending] = useState(false)
  const download = async () => {
    setPending(true)
    try {
      const { blob, filename } = await certificatePdf(certificate.id)
      saveBlob(blob, filenameFromDisposition(filename, `certificate-${certificate.number}.pdf`))
    } catch (error) {
      toastApiError(error)
    } finally {
      setPending(false)
    }
  }
  return (
    <Button variant="outline" onClick={download} disabled={pending} aria-busy={pending} {...props}>
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      {label}
    </Button>
  )
}

/** A reason textarea, required by every certificate action and kept in the audit log. */
function ReasonField({ id, value, onChange, error, placeholder }) {
  return (
    <FormField
      id={id}
      label="Reason"
      error={error ?? undefined}
      description="Kept with the certificate and in the audit log."
    >
      <Textarea
        rows={2}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </FormField>
  )
}

/** The requirements a student hasn't met. */
function MissingList({ eligibility }) {
  const missing = eligibility?.missing ?? []
  const failed = (eligibility?.requiredAssessments ?? []).filter((a) => !a.passed)
  return (
    <ul className="grid list-disc gap-1 pl-5 text-sm">
      {missing.map((m) =>
        m === 'assessments' && failed.length ? (
          <li key={m}>Has not passed: {failed.map((a) => a.title).join(', ')}</li>
        ) : (
          <li key={m}>{MISSING_TEXT[m] ?? m}</li>
        ),
      )}
    </ul>
  )
}

/**
 * Issue a certificate by hand. A student who hasn't met the requirements needs the override
 * box ticked; the API checks again and asks for it if things changed in the meantime.
 * @param {object} props
 * @param {boolean} props.open
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {string} props.enrolmentId
 * @param {string} props.studentName
 * @param {import('@/api/types').CertificateEligibility} props.eligibility
 */
export function IssueCertificateDialog({
  open,
  onOpenChange,
  enrolmentId,
  studentName,
  eligibility,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Issue a certificate</DialogTitle>
          <DialogDescription>
            {studentName} gets the certificate by email, and it can be checked on the public
            verification page straight away.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <IssueForm
            enrolmentId={enrolmentId}
            initialEligibility={eligibility}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function IssueForm({ enrolmentId, initialEligibility, onDone }) {
  const mutation = useIssueCertificate()
  const [eligibility, setEligibility] = useState(initialEligibility)
  const [reason, setReason] = useState('')
  const [override, setOverride] = useState(false)
  const [errors, setErrors] = useState(
    /** @type {{ reason?: string, override?: string, form?: string }} */ ({}),
  )
  const needsOverride = !eligibility.eligible

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!reason.trim()) next.reason = 'Say why you are issuing it by hand'
    if (needsOverride && !override) next.override = 'Tick this to issue without the requirements'
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      const cert = await mutation.mutateAsync({ enrolmentId, reason: reason.trim(), override })
      toast.success(`Certificate ${cert.number} issued`)
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.NOT_ELIGIBLE && apiError.data?.eligibility) {
        // Requirements changed since the page loaded: show them and ask for the override.
        setEligibility(apiError.data.eligibility)
        setOverride(false)
        setErrors({ override: apiError.message })
        return
      }
      setErrors({ form: apiError.message })
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {needsOverride && (
        <Alert variant="destructive">
          <AlertTitle>The requirements are not met</AlertTitle>
          <AlertDescription>
            <MissingList eligibility={eligibility} />
          </AlertDescription>
        </Alert>
      )}
      <ReasonField
        id="issue-reason"
        value={reason}
        onChange={setReason}
        error={errors.reason}
        placeholder={
          needsOverride
            ? 'e.g. Passed the practical assessment in person'
            : 'e.g. Completed offline'
        }
      />
      {needsOverride && (
        <div className="grid gap-1.5">
          <div className="flex items-start gap-3">
            <Checkbox
              id="issue-override"
              checked={override}
              onCheckedChange={(v) => setOverride(v === true)}
              aria-invalid={errors.override ? true : undefined}
              aria-describedby={errors.override ? 'issue-override-error' : undefined}
              className="mt-0.5"
            />
            <Label htmlFor="issue-override" className="leading-snug font-normal">
              Issue anyway. The certificate is marked as an override in the register and audit log.
            </Label>
          </div>
          {errors.override && (
            <p id="issue-override-error" className="text-sm font-medium text-destructive">
              {errors.override}
            </p>
          )}
        </div>
      )}
      {errors.form && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errors.form}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>
          {needsOverride ? 'Issue with override' : 'Issue certificate'}
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Replace a certificate with a new number (e.g. a corrected name or new branding), or renew it
 * with a new expiry date. The old one shows as "Replaced" on the verification page.
 * @param {{ certificate: import('@/api/types').Certificate | null, onOpenChange: (open: boolean) => void, onDone?: (cert: import('@/api/types').Certificate) => void }} props
 */
export function ReissueCertificateDialog({ certificate, onOpenChange, onDone }) {
  return (
    <Dialog open={Boolean(certificate)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reissue certificate</DialogTitle>
          <DialogDescription>
            A new certificate number replaces {certificate?.number}, using the student’s current
            name and the course’s current template. The award date stays the same.
          </DialogDescription>
        </DialogHeader>
        {certificate && (
          <ReissueForm
            certificate={certificate}
            onDone={(cert) => {
              onOpenChange(false)
              onDone?.(cert)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ReissueForm({ certificate, onDone }) {
  const timeZone = useTimeZone()
  const mutation = useReissueCertificate()
  const [reason, setReason] = useState('')
  const [expiry, setExpiry] = useState(/** @type {'keep' | 'none' | 'date'} */ ('keep'))
  const [date, setDate] = useState(() => dateInZone(certificate.expiresAt, timeZone))
  const [errors, setErrors] = useState(
    /** @type {{ reason?: string, date?: string, form?: string }} */ ({}),
  )
  const today = todayInZone(timeZone)
  const keepText = certificate.expiresAt
    ? `Keep the current expiry (${formatDate(certificate.expiresAt, timeZone, DATE_ONLY)})`
    : 'Keep it without an expiry date'

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!reason.trim()) next.reason = 'Say why it is being reissued'
    let expiresAt
    if (expiry === 'none') expiresAt = null
    if (expiry === 'date') {
      expiresAt = date ? endOfDayISO(date, timeZone) : undefined
      if (!expiresAt) next.date = 'Choose the new expiry date'
      else if (date < today) next.date = 'Choose today or a later date'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      const body = { id: certificate.id, reason: reason.trim() }
      if (expiry !== 'keep') body.expiresAt = expiresAt
      const cert = await mutation.mutateAsync(body)
      toast.success(`Reissued as ${cert.number}`)
      onDone(cert)
    } catch (err) {
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setErrors({ form: apiError.message })
    }
  }

  const choices = [
    ['keep', keepText],
    ['date', 'Set a new expiry date (renewal)'],
    ['none', 'No expiry date'],
  ]

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <ReasonField
        id="reissue-reason"
        value={reason}
        onChange={setReason}
        error={errors.reason}
        placeholder="e.g. Student changed their surname"
      />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Expiry</legend>
        {choices.map(([value, label]) => (
          <label key={value} className="flex min-h-9 items-center gap-3 text-sm">
            <input
              type="radio"
              name="reissue-expiry"
              value={value}
              checked={expiry === value}
              onChange={() => setExpiry(/** @type {any} */ (value))}
              className="size-4 accent-primary"
            />
            {label}
          </label>
        ))}
        {expiry === 'date' && (
          <FormField id="reissue-date" label="New expiry date" error={errors.date} className="pl-7">
            <Input
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full sm:w-48"
            />
          </FormField>
        )}
      </fieldset>
      {errors.form && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errors.form}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Reissue</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Revoke a certificate. The verification page then shows it as revoked and the student can no
 * longer download it. A revoked certificate is never issued again automatically.
 * @param {{ certificate: import('@/api/types').Certificate | null, onOpenChange: (open: boolean) => void }} props
 */
export function RevokeCertificateDialog({ certificate, onOpenChange }) {
  return (
    <Dialog open={Boolean(certificate)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Revoke certificate {certificate?.number}?</DialogTitle>
          <DialogDescription>
            Anyone checking it will see it was revoked, and {certificate?.studentName} can no longer
            download it. They are told by email. This can’t be undone, but you can issue a new
            certificate by hand later.
          </DialogDescription>
        </DialogHeader>
        {certificate && <RevokeForm certificate={certificate} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function RevokeForm({ certificate, onDone }) {
  const mutation = useRevokeCertificate()
  const [reason, setReason] = useState('')
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!reason.trim()) return setError('Say why it is being revoked')
    setError(null)
    try {
      await mutation.mutateAsync({ id: certificate.id, reason: reason.trim() })
      toast.success(`Certificate ${certificate.number} revoked`)
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setError(apiError.message)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <ReasonField
        id="revoke-reason"
        value={reason}
        onChange={setReason}
        error={error}
        placeholder="e.g. Issued in error"
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending} variant="destructive">
          Revoke certificate
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}
