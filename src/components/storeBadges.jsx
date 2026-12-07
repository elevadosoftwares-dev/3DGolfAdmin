import { Badge } from '@/components/ui/badge'
import { COUPON_STATES, couponState, orderStatusLabel } from '@/lib/store'
import { cn } from '@/lib/utils'

const ORDER_TONE = {
  pending: 'border-transparent bg-warning-soft text-warning',
  processing: 'border-transparent bg-primary/10 text-primary',
  paid: 'border-transparent bg-success-soft text-success',
  failed: 'border-transparent bg-destructive/10 text-destructive',
  expired: 'border-transparent bg-muted text-muted-foreground',
  partially_refunded: 'border-warning/50 text-warning',
  refunded: 'border-transparent bg-muted text-muted-foreground',
}

/** @param {{ status: import('@/api/types').Order['status'], className?: string }} props */
export function OrderStatusBadge({ status, className }) {
  return (
    <Badge variant="outline" className={cn(ORDER_TONE[status], className)}>
      {orderStatusLabel(status)}
    </Badge>
  )
}

const COUPON_TONE = {
  active: 'border-transparent bg-success-soft text-success',
  scheduled: 'border-transparent bg-primary/10 text-primary',
  expired: 'border-transparent bg-muted text-muted-foreground',
  used_up: 'border-transparent bg-warning-soft text-warning',
  inactive: 'border-transparent bg-muted text-muted-foreground',
}

/** Whether the coupon works today: Active, Starts later, Ended, Used up or Off. */
export function CouponStateBadge({ coupon }) {
  const state = couponState(coupon)
  return (
    <Badge variant="outline" className={COUPON_TONE[state]}>
      {COUPON_STATES[state]}
    </Badge>
  )
}
