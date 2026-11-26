import { useState } from 'react'
import { toast } from 'sonner'
import { toApiError } from '@/api/errors'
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
import { Textarea } from '@/components/ui/textarea'
import { formatMoney } from '@/lib/content'
import { personName } from '@/lib/enrolments'
import { useVoidPayment } from './hooks'

/** @param {{ payment: import('@/api/types').Payment, onDone: () => void }} props */
function VoidForm({ payment, onDone }) {
  const mutation = useVoidPayment()
  const [reason, setReason] = useState('')
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!reason.trim()) return setError('Say why (kept with the payment and in the audit log)')
    setError(null)
    try {
      await mutation.mutateAsync({ id: payment.id, reason: reason.trim() })
      toast.success('Payment voided')
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setError(apiError.message)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField id="void-reason" label="Reason" error={error ?? undefined}>
        <Textarea
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Recorded twice"
        />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending} variant="destructive">
          Void payment
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Cancel a payment recorded by mistake. It stays in the history as "Voided".
 * @param {{ payment: import('@/api/types').Payment | null, onOpenChange: (open: boolean) => void }} props
 */
export function VoidPaymentDialog({ payment, onOpenChange }) {
  return (
    <Dialog open={Boolean(payment)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Void this payment?</DialogTitle>
          <DialogDescription>
            {payment &&
              `${formatMoney(payment.amountMinor, payment.currency)} from ${personName(payment.student)}. It stays in the list as voided and no longer counts as paid.`}
          </DialogDescription>
        </DialogHeader>
        {payment && <VoidForm payment={payment} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
