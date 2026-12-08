import { Badge } from '@/components/ui/badge'
import { TICKET_PRIORITY, TICKET_STATUS } from '@/lib/support'
import { cn } from '@/lib/utils'

const STATUS_TONE = {
  open: 'border-transparent bg-warning-soft text-warning',
  answered: 'border-transparent bg-primary/10 text-primary',
  resolved: 'border-transparent bg-success-soft text-success',
}

/** @param {{ status: import('@/api/endpoints/support').TicketStatus, className?: string }} props */
export function TicketStatusBadge({ status, className }) {
  return (
    <Badge variant="outline" className={cn(STATUS_TONE[status], className)}>
      {TICKET_STATUS[status] ?? status}
    </Badge>
  )
}

/** Only high and low are worth a badge; normal is the default. */
export function TicketPriorityBadge({ priority }) {
  if (priority === 'normal') return null
  return (
    <Badge
      variant="outline"
      className={
        priority === 'high'
          ? 'border-transparent bg-destructive/10 text-destructive'
          : 'text-muted-foreground'
      }
    >
      {TICKET_PRIORITY[priority]} priority
    </Badge>
  )
}
