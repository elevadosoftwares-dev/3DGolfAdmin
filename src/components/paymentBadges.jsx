import { Badge } from '@/components/ui/badge'
import { ENROLMENT_PAYMENT, enrolmentPaymentText } from '@/lib/payments'
import { cn } from '@/lib/utils'

const TONE = {
  paid: 'border-transparent bg-success-soft text-success',
  free: 'border-transparent bg-primary/10 text-primary',
  unpaid: 'border-transparent bg-warning-soft text-warning',
  voided: 'border-transparent bg-muted text-muted-foreground',
}

/**
 * Payment state of an enrolment: "Paid £49.00", "Free" or "Not paid".
 * @param {{ payment: import('@/api/types').EnrolmentPayment | undefined, withAmount?: boolean }} props
 */
export function EnrolmentPaymentBadge({ payment, withAmount = false }) {
  if (!payment) return null
  return (
    <Badge variant="outline" className={cn(TONE[payment.status])}>
      {withAmount
        ? enrolmentPaymentText(payment)
        : (ENROLMENT_PAYMENT[payment.status] ?? payment.status)}
    </Badge>
  )
}

/** @param {{ status: 'paid' | 'voided' }} props */
export function PaymentStatusBadge({ status }) {
  return (
    <Badge variant="outline" className={cn(TONE[status])}>
      {status === 'voided' ? 'Voided' : 'Paid'}
    </Badge>
  )
}
