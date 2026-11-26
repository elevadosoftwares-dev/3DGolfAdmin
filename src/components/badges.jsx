import { Badge } from '@/components/ui/badge'
import { roleLabel } from '@/lib/permissions'
import { cn } from '@/lib/utils'

const STATUS_STYLES = {
  active: 'border-transparent bg-success-soft text-success',
  pending: 'border-transparent bg-warning-soft text-warning',
  inactive: 'border-transparent bg-muted text-muted-foreground',
}

const STATUS_LABELS = { active: 'Active', pending: 'Invited', inactive: 'Deactivated' }

/** @param {{ status: import('@/api/types').UserStatus }} props */
export function StatusBadge({ status }) {
  return (
    <Badge variant="outline" className={cn(STATUS_STYLES[status])}>
      {STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

/** @param {{ role: string, label?: string }} props label from the API (custom roles have one) */
export function RoleBadge({ role, label }) {
  return (
    <Badge variant={role === 'admin' ? 'default' : 'secondary'}>{roleLabel(role, label)}</Badge>
  )
}
