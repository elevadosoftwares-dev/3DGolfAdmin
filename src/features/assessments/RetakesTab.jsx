import { useState } from 'react'
import { toast } from 'sonner'
import { Banknote, Loader2, RotateCcw } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useTimeZone } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { GrantStatusBadge } from '@/components/assessmentBadges'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { EmptyState, ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { formatDate } from '@/lib/dates'
import { eligibilityText } from '@/lib/assessments'
import { formatMoney } from '@/lib/content'
import { endOfDayISO, personName, todayInZone } from '@/lib/enrolments'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { StudentPicker } from '@/features/enrolments/EnrolmentFields'
import { PaymentList } from '@/features/payments/PaymentList'
import { RecordPaymentDialog } from '@/features/payments/RecordPaymentDialog'
import { useAssessmentMutations, useEligibility, useGrants } from './hooks'

/** @param {{ assessmentId: string, student: { id: string } | null }} props */
function EligibilityNote({ assessmentId, student }) {
  const { data, isFetching, error } = useEligibility(assessmentId, student?.id)
  const timeZone = useTimeZone()
  if (!student) return null
  if (isFetching) {
    return (
      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Checking…
      </p>
    )
  }
  if (error) {
    const notEnrolled = toApiError(error).code === ErrorCodes.NOT_FOUND
    return (
      <p className="text-sm text-destructive" role="alert">
        {notEnrolled ? 'This student is not enrolled in the course.' : toApiError(error).message}
      </p>
    )
  }
  if (!data) return null
  return (
    <p className="text-sm" role="status">
      <span className="font-medium">Now: </span>
      {eligibilityText(data, (iso) => formatDate(iso, timeZone))}
    </p>
  )
}

/** @param {{ assessment: import('@/api/types').AssessmentDetail, onDone: () => void }} props */
function GrantForm({ assessment, onDone }) {
  const timeZone = useTimeZone()
  const { grant } = useAssessmentMutations(assessment.id)
  const [student, setStudent] = useState(null)
  const [reason, setReason] = useState('')
  const [waiveWait, setWaiveWait] = useState(Boolean(assessment.retake.waitHours))
  const [waiveFee, setWaiveFee] = useState(Boolean(assessment.retake.fee))
  const [expires, setExpires] = useState('')
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!student) next.userId = 'Choose a student'
    if (!reason.trim()) next.reason = 'Give a reason (kept in the audit log)'
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await grant.mutateAsync({
        userId: student.id,
        reason: reason.trim(),
        waiveWait,
        waiveFee,
        expiresAt: expires ? endOfDayISO(expires, timeZone) : null,
      })
      toast.success(`${personName(student)} can take one more attempt`)
      onDone()
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.VALIDATION_ERROR && apiError.details.length) {
        setErrors(Object.fromEntries(apiError.details.map((d) => [d.field, d.message])))
      } else if (
        apiError.code === ErrorCodes.NOT_ENROLLED ||
        apiError.code === ErrorCodes.GRANT_EXISTS
      ) {
        setErrors({ userId: apiError.message })
      } else setErrors({ form: apiError.message })
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField id="grant-student" label="Student" error={errors.userId}>
        <StudentPicker value={student} onChange={setStudent} />
      </FormField>
      <EligibilityNote assessmentId={assessment.id} student={student} />
      <FormField id="grant-reason" label="Reason" error={errors.reason}>
        <Textarea
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Illness on exam day, doctor's note received"
        />
      </FormField>
      <div className="grid gap-3">
        <label className="flex items-start gap-3 text-sm">
          <Checkbox
            checked={waiveWait}
            onCheckedChange={(c) => setWaiveWait(c === true)}
            className="mt-0.5"
          />
          <span>
            Skip the waiting period
            {assessment.retake.waitHours ? ` (${assessment.retake.waitHours} hours)` : ''}
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <Checkbox
            checked={waiveFee}
            onCheckedChange={(c) => setWaiveFee(c === true)}
            className="mt-0.5"
          />
          <span>
            Waive the retake fee
            {assessment.retake.fee
              ? ` (${formatMoney(assessment.retake.fee.amountMinor, assessment.retake.fee.currency)})`
              : ''}
          </span>
        </label>
      </div>
      <FormField
        id="grant-expires"
        label="Use by"
        optional
        error={errors.expiresAt}
        description="The override ends after this day if the student hasn't started the attempt."
      >
        <Input
          type="date"
          min={todayInZone(timeZone)}
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
        />
      </FormField>
      {errors.form && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errors.form}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={grant.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={grant.isPending}>Grant override</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Retake fees paid by students. Each payment unlocks one retake.
 * @param {{ assessment: import('@/api/types').AssessmentDetail }} props
 */
function RetakeFees({ assessment }) {
  const canRead = usePermission(Permissions.PAYMENTS_READ)
  const canManage = usePermission(Permissions.PAYMENTS_MANAGE)
  const [page, setPage] = useState(1)
  const [recording, setRecording] = useState(false)
  const fee = assessment.retake.fee
  if (!canRead && !canManage) return null
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Retake fees</CardTitle>
          <CardDescription>
            A student who failed needs to pay {formatMoney(fee.amountMinor, fee.currency)} before
            each retake. When they pay you (bank transfer, cash, card machine), record it here: the
            payment unlocks one retake. The attempt limit and waiting period still apply.
          </CardDescription>
        </CardHeader>
        {canManage && assessment.status === 'published' && (
          <CardContent>
            <Button className="w-fit" onClick={() => setRecording(true)}>
              <Banknote aria-hidden="true" /> Record retake fee
            </Button>
          </CardContent>
        )}
      </Card>
      {canRead && (
        <>
          <h2 className="text-base font-semibold">Retake fee payments</h2>
          <PaymentList
            params={{ purpose: 'retake_fee', assessmentId: assessment.id, page, pageSize: 10 }}
            onPageChange={setPage}
            showCourse={false}
            emptyTitle="No retake fees recorded"
          />
        </>
      )}
      <RecordPaymentDialog
        open={recording}
        onOpenChange={setRecording}
        target={{ purpose: 'retake_fee', assessment }}
      />
    </>
  )
}

/** @param {{ assessment: import('@/api/types').AssessmentDetail }} props */
export function RetakesTab({ assessment }) {
  const canOverride = usePermission(Permissions.RETAKES_OVERRIDE)
  const { data, isPending, isError, error, refetch } = useGrants(assessment.id)
  const { revokeGrant } = useAssessmentMutations(assessment.id)
  const [granting, setGranting] = useState(false)
  const [revoking, setRevoking] = useState(
    /** @type {import('@/api/types').RetakeGrant | null} */ (null),
  )
  const r = assessment.retake
  const rules = [
    assessment.maxAttempts ? `${assessment.maxAttempts} attempts in total` : 'Unlimited attempts',
    r.waitHours ? `wait ${r.waitHours} hours between attempts` : null,
    r.windowDays ? `retakes within ${r.windowDays} days of the first fail` : null,
    r.fee ? `retake fee ${formatMoney(r.fee.amountMinor, r.fee.currency)}` : null,
  ].filter(Boolean)

  return (
    <section className="grid gap-4" aria-label="Retakes">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Retake rules</CardTitle>
          <CardDescription>{rules.join(' · ')}. Change them under Settings.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            An override lets one student take one more attempt even if the rules say no. It ignores
            the attempt limit and the retake period, and can also skip the wait and the fee. It is
            used up when the attempt starts.
          </p>
          {canOverride && assessment.status === 'published' && (
            <Button className="w-fit" onClick={() => setGranting(true)}>
              <RotateCcw aria-hidden="true" /> Grant override
            </Button>
          )}
        </CardContent>
      </Card>

      {r.fee && <RetakeFees assessment={assessment} />}

      <h2 className="text-base font-semibold">Overrides</h2>
      {isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} title="Could not load overrides" />
      ) : data.data.length === 0 ? (
        <div className="rounded-lg border bg-card">
          <EmptyState title="No overrides granted" />
        </div>
      ) : (
        <ul className="grid gap-3" aria-label="Retake overrides">
          {data.data.map((g) => (
            <li
              key={g.id}
              className="grid gap-2 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="grid min-w-0 gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium wrap-anywhere">{personName(g.student)}</span>
                  <GrantStatusBadge status={g.status} />
                </span>
                <span className="text-sm wrap-anywhere">{g.reason}</span>
                <span className="text-xs text-muted-foreground">
                  {[g.waiveWait && 'no wait', g.waiveFee && 'no fee'].filter(Boolean).join(', ') ||
                    'Rules otherwise apply'}
                  {' · '}granted <FormattedDate value={g.createdAt} />
                  {g.grantedBy?.name && ` by ${g.grantedBy.name}`}
                  {g.expiresAt && (
                    <>
                      {' · '}use by <FormattedDate value={g.expiresAt} />
                    </>
                  )}
                  {g.usedAttempt && ` · used for attempt ${g.usedAttempt.attemptNumber}`}
                </span>
              </div>
              {canOverride && g.status === 'active' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => setRevoking(g)}
                >
                  Revoke
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={granting} onOpenChange={setGranting}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Grant a retake override</DialogTitle>
            <DialogDescription>
              One extra attempt at “{assessment.title}” for one student.
            </DialogDescription>
          </DialogHeader>
          {granting && <GrantForm assessment={assessment} onDone={() => setGranting(false)} />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(revoking)}
        onOpenChange={(open) => !open && setRevoking(null)}
        title="Revoke this override?"
        description={
          revoking
            ? `${personName(revoking.student)} will follow the normal retake rules again.`
            : ''
        }
        confirmLabel="Revoke override"
        pending={revokeGrant.isPending}
        onConfirm={async () => {
          try {
            await revokeGrant.mutateAsync(revoking.id)
            toast.success('Override revoked')
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </section>
  )
}
