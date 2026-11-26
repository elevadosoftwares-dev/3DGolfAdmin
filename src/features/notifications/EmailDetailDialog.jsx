import { Ban, Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { FormattedDate } from '@/components/FormattedDate'
import { NotificationStatusBadge, TestBadge } from '@/components/notificationBadges'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { usePermission } from '@/auth/usePermission'
import { toastApiError } from '@/lib/formErrors'
import { EMAIL_CATEGORY, triesText } from '@/lib/notifications'
import { Permissions } from '@/lib/permissions'
import { useCancelNotification, useNotification, useRetryNotification } from './hooks'

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Fact({ label, children }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </>
  )
}

/** What happened to the email, in one sentence. */
function StatusNote({ email }) {
  if (email.status === 'failed') {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Sending failed after {email.attempts} {email.attempts === 1 ? 'try' : 'tries'}:{' '}
          {email.lastError}
        </AlertDescription>
      </Alert>
    )
  }
  if (email.status === 'skipped') {
    return (
      <Alert>
        <AlertDescription>Not sent on purpose: {email.skipReasonText}.</AlertDescription>
      </Alert>
    )
  }
  if (email.status === 'queued' && email.attempts > 0) {
    return (
      <Alert>
        <AlertDescription>
          The last try failed ({email.lastError}). It will be tried again{' '}
          <FormattedDate value={email.nextAttemptAt} />.
        </AlertDescription>
      </Alert>
    )
  }
  return null
}

/**
 * One email from the log: who it went to, its text and every send attempt.
 * @param {{ id: string | null, onOpenChange: (open: boolean) => void }} props
 */
export function EmailDetailDialog({ id, onOpenChange }) {
  const canManage = usePermission(Permissions.NOTIFICATIONS_MANAGE)
  const { data: email, isPending, isError, error, refetch } = useNotification(id)
  const retry = useRetryNotification()
  const cancel = useCancelNotification()

  const run = async (mutation, message) => {
    try {
      await mutation.mutateAsync(/** @type {string} */ (id))
      toast.success(message)
    } catch (err) {
      toastApiError(err)
    }
  }

  return (
    <Dialog open={Boolean(id)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-6 wrap-anywhere">
            {email ? email.subject : 'Email'}
          </DialogTitle>
          <DialogDescription>
            {email ? `${email.templateName} · ${EMAIL_CATEGORY[email.category]}` : 'Loading…'}
          </DialogDescription>
        </DialogHeader>

        {isPending ? (
          <div className="grid gap-3" aria-busy="true" aria-label="Loading email">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} title="Could not load the email" />
        ) : (
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <NotificationStatusBadge status={email.status} />
              {email.isTest && <TestBadge />}
            </div>
            <StatusNote email={email} />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <Fact label="To">
                {email.to}
                {email.user && email.user.name && (
                  <span className="text-muted-foreground"> ({email.user.name})</span>
                )}
              </Fact>
              <Fact label="Language">{email.languageCode}</Fact>
              <Fact label="Queued">
                <FormattedDate value={email.createdAt} />
                {email.createdBy?.name && (
                  <span className="text-muted-foreground"> by {email.createdBy.name}</span>
                )}
              </Fact>
              <Fact label="Sent">
                <FormattedDate value={email.sentAt} fallback="Not sent" />
              </Fact>
              <Fact label="Tries">{triesText(email)}</Fact>
            </dl>

            <section aria-labelledby="email-text" className="grid gap-2">
              <h3 id="email-text" className="text-sm font-medium">
                Text
              </h3>
              {email.bodyHidden ? (
                <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                  Hidden: this email contains a one-time sign-in or reset link that anyone reading
                  the log could use. The link expires on its own.
                </p>
              ) : (
                <pre className="max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 font-sans text-sm whitespace-pre-wrap wrap-anywhere">
                  {email.body}
                </pre>
              )}
            </section>

            {email.deliveries.length > 0 && (
              <section aria-labelledby="email-tries" className="grid gap-2">
                <h3 id="email-tries" className="text-sm font-medium">
                  Send attempts
                </h3>
                <ol className="grid gap-2 text-sm">
                  {email.deliveries.map((d) => (
                    <li key={d.id} className="grid gap-0.5 rounded-md border p-2.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className={
                            d.success ? 'font-medium text-success' : 'font-medium text-destructive'
                          }
                        >
                          {d.success ? 'Delivered to the mail server' : 'Failed'}
                        </span>
                        <span className="text-muted-foreground">
                          <FormattedDate value={d.attemptedAt} />
                        </span>
                      </span>
                      {(d.error || d.response) && (
                        <span className="font-mono text-xs text-muted-foreground wrap-anywhere">
                          {d.error ?? d.response}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
        )}

        {email && canManage && (email.canRetry || email.canCancel) && (
          <DialogFooter>
            {email.canCancel && (
              <Button
                variant="outline"
                onClick={() => run(cancel, 'Email cancelled')}
                disabled={cancel.isPending}
                aria-busy={cancel.isPending}
              >
                {cancel.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Ban aria-hidden="true" />
                )}
                Cancel email
              </Button>
            )}
            {email.canRetry && (
              <Button
                onClick={() => run(retry, 'Sending again')}
                disabled={retry.isPending}
                aria-busy={retry.isPending}
              >
                {retry.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw aria-hidden="true" />
                )}
                Send again
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
