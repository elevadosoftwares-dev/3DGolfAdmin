import { useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useTimeZone } from '@/auth/authContext'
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
import { formatMoney } from '@/lib/content'
import { personName, todayInZone } from '@/lib/enrolments'
import { CURRENCIES, newPaymentDraft, paymentDraftToBody, paymentFieldName } from '@/lib/payments'
import { StudentPicker } from '@/features/enrolments/EnrolmentFields'
import { PaymentFields } from './PaymentFields'
import { useRecordPayment } from './hooks'

/**
 * @typedef {{ id: string, firstName: string, lastName: string, email: string }} StudentRef
 * @typedef {object} CourseTarget
 * @property {'course'} purpose
 * @property {{ id: string, student: StudentRef, course: { title: string | null, slug: string } }} enrolment
 * @property {{ amountMinor: number, currency: string } | null} [price] pre-fills the amount
 * @typedef {object} RetakeTarget
 * @property {'retake_fee'} purpose
 * @property {{ id: string, title: string, retake: { fee: { amountMinor: number, currency: string } | null } }} assessment
 * @property {StudentRef | null} [student] leave out to pick one
 */

/** @param {{ target: CourseTarget | RetakeTarget, onDone: () => void }} props */
function RecordPaymentForm({ target, onDone }) {
  const timeZone = useTimeZone()
  const today = todayInZone(timeZone)
  const mutation = useRecordPayment()
  const isRetake = target.purpose === 'retake_fee'
  const price = isRetake ? target.assessment.retake.fee : target.price
  const [draft, setDraft] = useState(() => newPaymentDraft(price, today, CURRENCIES[0]))
  const [student, setStudent] = useState(isRetake ? (target.student ?? null) : null)
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  const onSubmit = async (event) => {
    event.preventDefault()
    const { errors: next, body } = paymentDraftToBody(draft, { today, timeZone })
    if (isRetake && !student) next.userId = 'Choose a student'
    setErrors(next)
    if (Object.keys(next).length) return

    const request = isRetake
      ? { purpose: 'retake_fee', assessmentId: target.assessment.id, userId: student.id, ...body }
      : { purpose: 'course', enrolmentId: target.enrolment.id, ...body }
    try {
      const payment = await mutation.mutateAsync(request)
      const amount = formatMoney(payment.amountMinor, payment.currency)
      const who = personName(payment.student)
      toast.success(
        isRetake
          ? `Retake fee recorded for ${who}. They can start one retake.`
          : payment.method === 'complimentary'
            ? `Free place recorded for ${who}`
            : `${amount} recorded for ${who}`,
      )
      onDone()
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.VALIDATION_ERROR && apiError.details.length) {
        setErrors(
          Object.fromEntries(apiError.details.map((d) => [paymentFieldName(d.field), d.message])),
        )
      } else if (apiError.code === ErrorCodes.NOT_ENROLLED) {
        setErrors({ userId: apiError.message })
      } else {
        setErrors({ form: apiError.message })
      }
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
      {isRetake && (
        <FormField id="payment-student" label="Student" error={errors.userId}>
          {target.student ? (
            <p className="text-sm">
              {personName(target.student)}{' '}
              <span className="text-muted-foreground">({target.student.email})</span>
            </p>
          ) : (
            <StudentPicker value={student} onChange={setStudent} />
          )}
        </FormField>
      )}
      <PaymentFields
        idPrefix="payment"
        value={draft}
        onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        errors={errors}
        today={today}
        disabled={mutation.isPending}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Record payment</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Record money received outside the system (or a free place) for a course enrolment,
 * or a retake fee that unlocks one retake.
 * @param {{ open: boolean, onOpenChange: (open: boolean) => void, target: CourseTarget | RetakeTarget }} props
 */
export function RecordPaymentDialog({ open, onOpenChange, target }) {
  const isRetake = target.purpose === 'retake_fee'
  const fee = isRetake ? target.assessment.retake.fee : null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isRetake ? 'Record a retake fee' : 'Record a payment'}</DialogTitle>
          <DialogDescription>
            {isRetake
              ? `For “${target.assessment.title}”${fee ? ` (fee ${formatMoney(fee.amountMinor, fee.currency)})` : ''}. Each payment unlocks one retake; the attempt limit and waiting period still apply.`
              : `${personName(target.enrolment.student)} · ${target.enrolment.course.title ?? target.enrolment.course.slug}. This doesn’t change their access.`}
          </DialogDescription>
        </DialogHeader>
        {open && <RecordPaymentForm target={target} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
