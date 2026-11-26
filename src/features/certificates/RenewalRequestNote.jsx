import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/errors'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Textarea } from '@/components/ui/textarea'
import { useDismissRenewal } from '@/features/notifications/hooks'

/**
 * The student's open request to renew a certificate, with the two ways to close it:
 * reissue with a new expiry (renewed) or dismiss.
 * @param {{ cert: import('@/api/types').Certificate, canIssue: boolean, onReissue: () => void }} props
 */
export function RenewalRequestNote({ cert, canIssue, onReissue }) {
  const [dismissing, setDismissing] = useState(false)
  const request = /** @type {NonNullable<import('@/api/types').Certificate['renewalRequest']>} */ (
    cert.renewalRequest
  )
  return (
    <Alert className="mb-4 border-primary/40">
      <AlertTitle>Renewal requested</AlertTitle>
      <AlertDescription className="grid gap-2">
        <p>
          {cert.studentName} asked to renew this certificate on{' '}
          <FormattedDate value={request.requestedAt} />.
          {request.note && <span className="block whitespace-pre-wrap">“{request.note}”</span>}
        </p>
        <p>Reissue it with a new expiry date to renew it; that also closes the request.</p>
        {canIssue && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onReissue}>
              <RefreshCw aria-hidden="true" /> Reissue with new expiry
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDismissing(true)}>
              Dismiss request
            </Button>
          </div>
        )}
      </AlertDescription>
      <Dialog open={dismissing} onOpenChange={setDismissing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Dismiss the renewal request?</DialogTitle>
            <DialogDescription>
              The certificate stays as it is. {cert.studentName} can ask again later.
            </DialogDescription>
          </DialogHeader>
          {dismissing && <DismissForm cert={cert} onDone={() => setDismissing(false)} />}
        </DialogContent>
      </Dialog>
    </Alert>
  )
}

function DismissForm({ cert, onDone }) {
  const mutation = useDismissRenewal()
  const [note, setNote] = useState('')
  const [error, setError] = useState(/** @type {string | null} */ (null))
  const onSubmit = async (event) => {
    event.preventDefault()
    try {
      await mutation.mutateAsync({ id: cert.id, note: note.trim() })
      toast.success('Renewal request dismissed')
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setError(apiError.message)
    }
  }
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField
        id="dismiss-note"
        label="Note"
        optional
        error={error ?? undefined}
        description="For staff only, kept in the audit log."
      >
        <Textarea
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Booked onto the March refresher"
        />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Dismiss request</SubmitButton>
      </DialogFooter>
    </form>
  )
}
