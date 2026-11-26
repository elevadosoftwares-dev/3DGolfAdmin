import { Badge } from '@/components/ui/badge'
import { NOTIFICATION_STATUS } from '@/lib/notifications'
import { cn } from '@/lib/utils'

const TONE = {
  queued: 'border-transparent bg-muted text-foreground',
  sending: 'border-transparent bg-muted text-foreground',
  sent: 'border-transparent bg-success-soft text-success',
  failed: 'border-transparent bg-destructive/10 text-destructive',
  skipped: 'border-transparent bg-warning-soft text-warning',
  cancelled: 'border-transparent bg-muted text-muted-foreground',
}

/** @param {{ status: import('@/api/types').NotificationStatus, className?: string }} props */
export function NotificationStatusBadge({ status, className }) {
  return (
    <Badge variant="outline" className={cn(TONE[status], className)}>
      {NOTIFICATION_STATUS[status] ?? status}
    </Badge>
  )
}

/** Marks a test email sent from the template editor. */
export function TestBadge() {
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Test
    </Badge>
  )
}
