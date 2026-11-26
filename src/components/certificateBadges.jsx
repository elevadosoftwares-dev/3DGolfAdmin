import { Badge } from '@/components/ui/badge'
import { CERTIFICATE_STATUS } from '@/lib/certificates'
import { cn } from '@/lib/utils'

const TONE = {
  active: 'border-transparent bg-success-soft text-success',
  expired: 'border-transparent bg-warning-soft text-warning',
  revoked: 'border-transparent bg-destructive/10 text-destructive',
  superseded: 'border-transparent bg-muted text-muted-foreground',
}

/** @param {{ status: import('@/api/types').CertificateStatus, className?: string }} props */
export function CertificateStatusBadge({ status, className }) {
  return (
    <Badge variant="outline" className={cn(TONE[status], className)}>
      {CERTIFICATE_STATUS[status] ?? status}
    </Badge>
  )
}

/** The student asked to renew the certificate (from an expiry email). */
export function RenewalBadge() {
  return (
    <Badge variant="outline" className="border-primary/40 text-primary">
      Renewal requested
    </Badge>
  )
}

/** Marks a certificate issued without the requirements being met. */
export function OverrideBadge() {
  return (
    <Badge variant="outline" className="border-warning/50 text-warning">
      Override
    </Badge>
  )
}
