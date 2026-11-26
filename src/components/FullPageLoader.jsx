import { Loader2 } from 'lucide-react'

/**
 * Full-page spinner, e.g. while the session is restored.
 * @param {{ label?: string }} props
 */
export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-primary" aria-hidden="true" />
        <span className="text-sm">{label}</span>
      </div>
    </div>
  )
}
