import { LinkIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

/**
 * "This link is invalid or has expired", with a next step.
 * @param {{ message?: string, actionLabel: string, actionTo: string, hint?: string, back?: { to: string, label: string } }} props
 */
export function InvalidLink({
  message,
  actionLabel,
  actionTo,
  hint,
  back = { to: '/login', label: 'Back to login' },
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 text-center">
      <LinkIcon className="size-8 text-destructive" aria-hidden="true" />
      <p className="font-medium">This link is invalid or has expired</p>
      {message && !/^this link is invalid or has expired.?$/i.test(message.trim()) && (
        <p className="text-sm text-muted-foreground">{message}</p>
      )}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to={actionTo}>{actionLabel}</Link>
        </Button>
        {back.to !== actionTo && (
          <Button asChild variant="outline">
            <Link to={back.to}>{back.label}</Link>
          </Button>
        )}
      </div>
    </div>
  )
}
