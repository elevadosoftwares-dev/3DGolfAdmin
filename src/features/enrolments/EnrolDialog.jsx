import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertCircle } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useTimeZone } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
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
import { Textarea } from '@/components/ui/textarea'
import { endOfDayISO, EXPIRY_CHOICES, personName, todayInZone } from '@/lib/enrolments'
import {
  coursePrice,
  CURRENCIES,
  newPaymentDraft,
  paymentDraftToBody,
  paymentFieldName,
} from '@/lib/payments'
import { Permissions } from '@/lib/permissions'
import { PaymentFields } from '@/features/payments/PaymentFields'
import { ExpiryField, PublishedCourseSelect, StudentPicker } from './EnrolmentFields'
import { useCreateEnrolment } from './hooks'

/**
 * @typedef {object} EnrolPreset
 * @property {{ id: string, firstName: string, lastName: string, email: string }} [student]
 * @property {{ id: string, title: string | null, accessDurationDays: number | null, prices?: { amountMinor: number, currency: string }[] }} [course]
 */

/** @param {EnrolPreset & { onDone: () => void }} props */
function EnrolForm({ student: presetStudent, course: presetCourse, onDone }) {
  const navigate = useNavigate()
  const timeZone = useTimeZone()
  const mutation = useCreateEnrolment()
  const [student, setStudent] = useState(presetStudent ?? null)
  const [course, setCourse] = useState(presetCourse ?? null)
  const [expiry, setExpiry] = useState({ mode: 'course', date: '' })
  const [note, setNote] = useState('')
  const canRecordPayment = usePermission(Permissions.PAYMENTS_MANAGE)
  const today = todayInZone(timeZone)
  const [payMode, setPayMode] = useState(/** @type {'none' | 'record'} */ ('none'))
  const [payment, setPayment] = useState(() =>
    newPaymentDraft(coursePrice(presetCourse), today, CURRENCIES[0]),
  )
  // A new course pre-fills its price, unless an amount was typed for the old one.
  const chooseCourse = (next) => {
    const oldPrice = coursePrice(course)
    const fresh = newPaymentDraft(coursePrice(next), today, CURRENCIES[0])
    setPayment((p) =>
      p.amount === '' || p.amount === newPaymentDraft(oldPrice, today, CURRENCIES[0]).amount
        ? { ...p, amount: fresh.amount, currency: fresh.currency }
        : p,
    )
    setCourse(next)
  }
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [formMessage, setFormMessage] = useState(/** @type {string | null} */ (null))

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!student) next.userId = 'Choose a student'
    if (!course) next.courseId = 'Choose a course'
    if (expiry.mode === 'date' && !expiry.date) next.expiresAt = 'Choose the last day of access'
    const paid = payMode === 'record' ? paymentDraftToBody(payment, { today, timeZone }) : null
    if (paid) Object.assign(next, paid.errors)
    setErrors(next)
    setFormMessage(null)
    if (Object.keys(next).length) return

    const body = { userId: student.id, courseId: course.id }
    if (expiry.mode === 'date') body.expiresAt = endOfDayISO(expiry.date, timeZone)
    if (expiry.mode === 'never') body.expiresAt = null
    if (note.trim()) body.note = note.trim()
    if (paid) body.payment = paid.body

    try {
      const enrolment = await mutation.mutateAsync(body)
      toast.success(
        enrolment.reactivated
          ? `Access restored for ${personName(student)}. Their earlier progress is kept.`
          : `${personName(student)} enrolled`,
        { action: { label: 'View', onClick: () => navigate(`/enrolments/${enrolment.id}`) } },
      )
      onDone()
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.VALIDATION_ERROR && apiError.details.length) {
        setErrors(
          Object.fromEntries(apiError.details.map((d) => [paymentFieldName(d.field), d.message])),
        )
      } else if (apiError.code === ErrorCodes.NOT_A_STUDENT || apiError.code === 'USER_NOT_FOUND') {
        setErrors({ userId: apiError.message })
      } else {
        setFormMessage(apiError.message)
      }
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formMessage && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{formMessage}</AlertDescription>
        </Alert>
      )}
      <FormField id="enrol-student" label="Student" error={errors.userId}>
        {presetStudent ? (
          <p className="text-sm">
            {personName(presetStudent)}{' '}
            <span className="text-muted-foreground">({presetStudent.email})</span>
          </p>
        ) : (
          <StudentPicker value={student} onChange={setStudent} />
        )}
      </FormField>
      <FormField id="enrol-course" label="Course" error={errors.courseId}>
        {presetCourse ? (
          <p className="text-sm">{presetCourse.title}</p>
        ) : (
          <PublishedCourseSelect
            id="enrol-course"
            value={course?.id ?? ''}
            onChange={chooseCourse}
          />
        )}
      </FormField>
      <ExpiryField
        idPrefix="enrol-expiry"
        value={expiry}
        onChange={setExpiry}
        choices={EXPIRY_CHOICES}
        accessDurationDays={course ? course.accessDurationDays : undefined}
        error={errors.expiresAt}
      />
      {canRecordPayment && (
        <fieldset className="grid gap-3 rounded-lg border p-3 sm:p-4">
          <legend className="px-1 text-sm font-medium">Payment</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {[
              ['none', 'Not paid yet'],
              ['record', 'Record a payment now'],
            ].map(([value, label]) => (
              <label
                key={value}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm"
              >
                <input
                  type="radio"
                  name="enrol-payment"
                  value={value}
                  checked={payMode === value}
                  onChange={() => setPayMode(value)}
                  className="size-6 shrink-0 accent-[var(--primary)] lg:size-4"
                />
                {label}
              </label>
            ))}
          </div>
          {payMode === 'record' ? (
            <PaymentFields
              idPrefix="enrol-payment"
              value={payment}
              onChange={(patch) => setPayment((p) => ({ ...p, ...patch }))}
              errors={errors}
              today={today}
              disabled={mutation.isPending}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              The student gets access either way. You can record a payment later from the enrolment.
            </p>
          )}
        </fieldset>
      )}
      <FormField
        id="enrol-note"
        label="Note"
        optional
        error={errors.note}
        description="Only admins see this."
      >
        <Textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Enrol student</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Give a student access to a course. Pass `student` or `course` to fix one side
 * (from a user's page or a course's Students tab).
 * @param {EnrolPreset & { open: boolean, onOpenChange: (open: boolean) => void }} props
 */
export function EnrolDialog({ open, onOpenChange, student, course }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enrol a student</DialogTitle>
          <DialogDescription>
            The student gets access to the published course straight away. If they had access
            before, it is restored with their progress.
          </DialogDescription>
        </DialogHeader>
        {open && <EnrolForm student={student} course={course} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
