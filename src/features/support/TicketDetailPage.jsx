import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Lock, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useMe } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { TicketPriorityBadge, TicketStatusBadge } from '@/components/supportBadges'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import {
  categoryLabel,
  DATA_REQUEST,
  DATA_REQUEST_OPTIONS,
  SUPPORT_CATEGORY_OPTIONS,
  TICKET_PRIORITY_OPTIONS,
  TICKET_STATUS_OPTIONS,
} from '@/lib/support'
import { cn } from '@/lib/utils'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { PrivacyActions } from '@/features/users/PrivacyActions'
import { useReplyToTicket, useSupportStaff, useTicket, useUpdateTicket } from './hooks'

const linkClass = 'touch-target text-primary underline-offset-4 hover:underline'

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Detail({ label, children }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}

/** One message in the conversation. */
function Message({ message, studentName }) {
  const who = message.fromStaff ? (message.author?.name ?? 'Staff') : studentName
  return (
    <li
      className={cn(
        'grid gap-1 rounded-lg border p-3 sm:p-4',
        message.internal
          ? 'border-dashed border-warning/60 bg-warning-soft/40'
          : message.fromStaff
            ? 'bg-primary/5 sm:ml-10'
            : 'bg-card sm:mr-10',
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">
          {who}
          {message.fromStaff && !message.internal && (
            <span className="font-normal text-muted-foreground"> · Staff</span>
          )}
          {message.internal && (
            <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-warning">
              <Lock className="size-3" aria-hidden="true" /> Internal note (not shown to the
              student)
            </span>
          )}
        </span>
        <span className="text-xs text-muted-foreground">
          <FormattedDate value={message.createdAt} />
        </span>
      </div>
      <p className="text-sm whitespace-pre-wrap wrap-anywhere">{message.body}</p>
    </li>
  )
}

/** Reply to the student or add an internal note. */
function ReplyBox({ ticket }) {
  const reply = useReplyToTicket()
  const [mode, setMode] = useState(/** @type {'reply' | 'note'} */ ('reply'))
  const [message, setMessage] = useState('')
  const [resolve, setResolve] = useState(false)
  const [error, setError] = useState('')
  const closed = ticket.student.anonymised
  const internal = mode === 'note' || closed

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!message.trim()) return setError(internal ? 'Write the note' : 'Write your reply')
    setError('')
    try {
      await reply.mutateAsync({ id: ticket.id, message: message.trim(), internal, resolve })
      toast.success(
        internal
          ? 'Note added'
          : resolve
            ? 'Reply sent and request resolved'
            : `Reply sent to ${ticket.student.name || 'the student'}`,
      )
      setMessage('')
      setResolve(false)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.sessionEnded) return
      setError(apiError.message)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        {closed ? (
          <CardTitle className="text-base">Add an internal note</CardTitle>
        ) : (
          <Tabs value={mode} onValueChange={(v) => setMode(/** @type {any} */ (v))}>
            <TabsList>
              <TabsTrigger value="reply">Reply to student</TabsTrigger>
              <TabsTrigger value="note">Internal note</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="grid gap-3">
          <Label htmlFor="ticket-reply" className="sr-only">
            {internal ? 'Internal note' : 'Reply'}
          </Label>
          <Textarea
            id="ticket-reply"
            rows={5}
            maxLength={10000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              internal
                ? 'Only staff can see this.'
                : `Hi ${ticket.student.name.split(' ')[0] || 'there'}, …`
            }
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? 'ticket-reply-error' : 'ticket-reply-help'}
            disabled={reply.isPending}
            className={internal ? 'border-dashed border-warning/60' : undefined}
          />
          {error ? (
            <p
              id="ticket-reply-error"
              role="alert"
              className="text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : (
            <p id="ticket-reply-help" className="text-xs text-muted-foreground">
              {internal
                ? 'Notes are for the team: the student isn’t told about them.'
                : 'The student gets your reply by email and sees it in the app.'}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {ticket.status !== 'resolved' ? (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ticket-resolve"
                  checked={resolve}
                  onCheckedChange={(v) => setResolve(v === true)}
                  disabled={reply.isPending}
                />
                <Label htmlFor="ticket-resolve" className="font-normal">
                  Mark as resolved
                </Label>
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">
                {internal ? '' : 'Replying opens the request again for the student.'}
              </span>
            )}
            <Button type="submit" disabled={reply.isPending}>
              {reply.isPending ? 'Sending…' : internal ? 'Add note' : 'Send reply'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

/** Status, priority, topic and who handles it. */
function ManageCard({ ticket }) {
  const me = useMe()
  const update = useUpdateTicket()
  const staff = useSupportStaff().data ?? []
  const staffOptions = staff.map((s) => ({
    value: s.id,
    label: `${s.firstName} ${s.lastName}`.trim() + (s.id === me?.id ? ' (you)' : ''),
  }))
  if (ticket.assignedTo && !staffOptions.some((o) => o.value === ticket.assignedTo.id)) {
    staffOptions.push({ value: ticket.assignedTo.id, label: ticket.assignedTo.name })
  }

  const change = async (body, message) => {
    try {
      await update.mutateAsync({ id: ticket.id, ...body })
      toast.success(message)
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="text-base">Handling</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <FilterSelect
          triggerClassName="w-full"
          id="ticket-status"
          label="Status"
          value={ticket.status}
          options={TICKET_STATUS_OPTIONS}
          onChange={(status) =>
            change(
              { status },
              status === 'resolved' ? 'Request resolved. The student was told.' : 'Status changed',
            )
          }
        />
        <FilterSelect
          triggerClassName="w-full"
          id="ticket-assigned"
          label="Assigned to"
          value={ticket.assignedTo?.id ?? ''}
          allLabel="Not assigned"
          options={staffOptions}
          onChange={(assignedTo) =>
            change(
              { assignedTo: assignedTo || null },
              assignedTo ? 'Request assigned' : 'Unassigned',
            )
          }
        />
        {me && ticket.assignedTo?.id !== me.id && (
          <Button
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => change({ assignedTo: me.id }, 'Assigned to you')}
            disabled={update.isPending}
          >
            Assign to me
          </Button>
        )}
        <FilterSelect
          triggerClassName="w-full"
          id="ticket-priority"
          label="Priority"
          value={ticket.priority}
          options={TICKET_PRIORITY_OPTIONS}
          onChange={(priority) => change({ priority }, 'Priority changed')}
        />
        <FilterSelect
          triggerClassName="w-full"
          id="ticket-category"
          label="Topic"
          value={ticket.category}
          options={SUPPORT_CATEGORY_OPTIONS}
          onChange={(category) => change({ category }, 'Topic changed')}
        />
        {ticket.category === 'data_request' && (
          <FilterSelect
            id="ticket-data-request"
            label="Data request"
            value={ticket.dataRequest ?? ''}
            options={DATA_REQUEST_OPTIONS}
            onChange={(dataRequest) => change({ dataRequest }, 'Request type changed')}
          />
        )}
      </CardContent>
    </Card>
  )
}

/** The student, their course and their other requests. */
function StudentCard({ ticket }) {
  const canReadUsers = usePermission(Permissions.USERS_READ)
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  const { student } = ticket
  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="text-base">Student</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3">
          <Detail label="Name">
            {canReadUsers ? (
              <Link to={`/users/${student.id}`} className={linkClass}>
                {student.name || 'Student'}
              </Link>
            ) : (
              student.name
            )}
            {student.anonymised && (
              <Badge variant="secondary" className="ml-2">
                Data deleted
              </Badge>
            )}
          </Detail>
          {!student.anonymised && (
            <Detail label="Email">
              <a href={`mailto:${student.email}`} className={linkClass}>
                {student.email}
              </a>
            </Detail>
          )}
          {ticket.course && (
            <Detail label="Course">
              {canReadCourses ? (
                <Link to={`/courses/${ticket.course.id}`} className={linkClass}>
                  {ticket.course.title}
                </Link>
              ) : (
                ticket.course.title
              )}
            </Detail>
          )}
          <Detail label="Sent">
            <FormattedDate value={ticket.createdAt} />
          </Detail>
          {ticket.firstResponseAt && (
            <Detail label="First reply">
              <FormattedDate value={ticket.firstResponseAt} />
            </Detail>
          )}
          {ticket.otherRequests.length > 0 && (
            <Detail label="Other requests">
              <ul className="grid gap-1">
                {ticket.otherRequests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <Link to={`/support/${r.id}`} className={`${linkClass} wrap-anywhere`}>
                      {r.number}: {r.subject}
                    </Link>
                    <TicketStatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </Detail>
          )}
        </dl>
      </CardContent>
    </Card>
  )
}

/** What to do for a personal data request. */
function DataRequestCard({ ticket }) {
  if (ticket.category !== 'data_request') return null
  const kind = ticket.dataRequest
  return (
    <Card className="border-warning/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldAlert className="size-4 text-warning" aria-hidden="true" />
          Personal data request: {DATA_REQUEST[kind] ?? 'not specified'}
        </CardTitle>
        <CardDescription>
          {kind === 'export'
            ? 'Download the student’s data and send it to them (attach it to an email from your support inbox), then resolve the request. Students can also download it themselves from Account › Privacy.'
            : kind === 'deletion'
              ? 'Check there’s no reason to keep the account (for example an open refund), then delete the personal data. The request is resolved automatically and kept as a record.'
              : 'Update the student’s details on their user page, reply to confirm, then resolve the request.'}{' '}
          Answer within one month of the request.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <PrivacyActions user={ticket.student} ticketId={ticket.id} />
      </CardContent>
    </Card>
  )
}

/** `/support/:id`: one help request with its conversation. */
export function TicketDetailPage() {
  const { id = '' } = useParams()
  const { data: ticket, isPending, isError, error, refetch } = useTicket(id)

  if (isError) {
    const { code } = toApiError(error)
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return (
      <ErrorState error={error} onRetry={() => refetch()} title="Could not load this request" />
    )
  }
  if (isPending) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
        <Link to="/support">
          <ArrowLeft aria-hidden="true" /> Support
        </Link>
      </Button>
      <PageHeader
        title={ticket.subject}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>
              {ticket.number} · {categoryLabel(ticket)}
            </span>
            <TicketStatusBadge status={ticket.status} />
            <TicketPriorityBadge priority={ticket.priority} />
          </span>
        }
      />
      {ticket.student.anonymised && (
        <Alert className="mb-4">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>
            This student’s personal data was deleted, so they can’t be emailed. You can still add
            internal notes.
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-4">
          <DataRequestCard ticket={ticket} />
          <section aria-label="Conversation">
            <ol className="grid gap-3">
              {ticket.messages.map((m) => (
                <Message key={m.id} message={m} studentName={ticket.student.name || 'Student'} />
              ))}
            </ol>
          </section>
          <ReplyBox ticket={ticket} />
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <ManageCard ticket={ticket} />
          <StudentCard ticket={ticket} />
        </div>
      </div>
    </>
  )
}
