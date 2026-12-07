import { useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle } from 'lucide-react'
import { toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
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
import { Textarea } from '@/components/ui/textarea'
import { formatMoney, minorToInput } from '@/lib/content'
import { refundableMinor, refundDraftToBody } from '@/lib/store'
import { useRefundOrder } from './hooks'

/** @param {{ order: import('@/api/types').Order, onDone: () => void }} props */
function RefundForm({ order, onDone }) {
  const mutation = useRefundOrder()
  const left = refundableMinor(order)
  const [draft, setDraft] = useState({ amount: minorToInput(left, order.currency), reason: '' })
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  const onSubmit = async (event) => {
    event.preventDefault()
    const { error, body } = refundDraftToBody(draft, order)
    if (error) return setErrors({ amount: error })
    setErrors({})
    try {
      const updated = await mutation.mutateAsync({ id: order.id, ...body })
      const refunded = updated.refundedMinor - order.refundedMinor
      toast.success(
        refunded > 0
          ? `${formatMoney(refunded, order.currency)} refunded on ${order.number}`
          : `Refund of ${order.number} sent to Stripe`,
      )
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.sessionEnded) return
      const onAmount = apiError.details.some((d) => d.field === 'amountMinor')
      setErrors(onAmount ? { amount: apiError.message } : { form: apiError.message })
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
      <FormField
        id="refund-amount"
        label={`Amount (${order.currency})`}
        error={errors.amount}
        description={`Up to ${formatMoney(left, order.currency)}. Lower it for a partial refund.`}
      >
        <Input
          inputMode="decimal"
          autoComplete="off"
          value={draft.amount}
          onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
          disabled={mutation.isPending}
        />
      </FormField>
      <FormField id="refund-reason" label="Reason" optional error={errors.reason}>
        <Textarea
          rows={2}
          maxLength={500}
          value={draft.reason}
          onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))}
          placeholder="e.g. Bought the wrong course"
          disabled={mutation.isPending}
        />
      </FormField>
      <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
        The money goes back to the student’s card (it can take 5–10 days) and they get an email.
        Their access stays: revoke it from the enrolment if they shouldn’t keep the course.
      </p>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending} variant="destructive">
          Refund
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Refund an order through Stripe, in full or in part.
 * @param {{ order: import('@/api/types').Order, open: boolean, onOpenChange: (open: boolean) => void }} props
 */
export function RefundOrderDialog({ order, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Refund {order.number}?</DialogTitle>
          <DialogDescription>
            Paid {formatMoney(order.totalMinor, order.currency)}
            {order.refundedMinor > 0 &&
              `, ${formatMoney(order.refundedMinor, order.currency)} already refunded`}
            .
          </DialogDescription>
        </DialogHeader>
        {open && <RefundForm order={order} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
