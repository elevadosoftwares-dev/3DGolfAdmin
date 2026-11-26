import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Mails, Play, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { exportNotifications } from '@/api/endpoints/notifications'
import { useTimeZone } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { NotificationStatusBadge, TestBadge } from '@/components/notificationBadges'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { zonedStartOfDayISO } from '@/lib/dates'
import { toastApiError } from '@/lib/formErrors'
import { NOTIFICATION_FILTERS, triesText } from '@/lib/notifications'
import { Permissions } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { EmailDetailDialog } from './EmailDetailDialog'
import {
  useEmailTemplates,
  useNotificationSettings,
  useNotifications,
  useNotificationSummary,
  useRetryFailed,
  useRunNotifications,
} from './hooks'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)

/** One count above the log; clicking it filters the log. */
function CountCard({ label, value, hint, tone, active, onClick, children }) {
  return (
    <div
      className={cn(
        'grid min-w-0 gap-1 rounded-lg border bg-card p-3',
        active && 'border-primary ring-1 ring-primary',
      )}
    >
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className="touch-target grid gap-0.5 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={cn('text-2xl font-semibold tabular-nums', tone)}>{value ?? '–'}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </button>
      {children}
    </div>
  )
}

/** Where emails go: shown when the server prints instead of sending, or timers are off. */
function DeliveryNote() {
  const { data } = useNotificationSettings()
  if (!data) return null
  if (data.transport === 'console') {
    return (
      <Alert className="mb-4">
        <AlertDescription>
          This server prints emails to its console instead of sending them (MAIL_TRANSPORT=console).
          They are marked sent here, but nobody receives them.
        </AlertDescription>
      </Alert>
    )
  }
  if (!data.backgroundWorker) {
    return (
      <Alert className="mb-4">
        <AlertDescription>
          The background sender is off on this server. Emails go out when the scheduled task runs,
          or when you press Run now.
        </AlertDescription>
      </Alert>
    )
  }
  return null
}

/** @param {{ email: import('@/api/types').Notification, onOpen: () => void }} props */
function SubjectButton({ email, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="touch-target block max-w-full truncate text-left font-medium text-primary underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
      title={email.subject}
    >
      {email.subject}
    </button>
  )
}

/** `/emails`: every email queued, sent, skipped or failed, with retries. */
export function EmailLogPage() {
  const { get, getPage, update } = useUrlParams()
  const timeZone = useTimeZone()
  const canManage = usePermission(Permissions.NOTIFICATIONS_MANAGE)
  const { data: templates } = useEmailTemplates()
  const templateOptions = (templates?.data ?? []).map((t) => ({ value: t.key, label: t.name }))
  const summary = useNotificationSummary()
  const retryFailed = useRetryFailed()
  const runNow = useRunNotifications()
  const [confirmRetry, setConfirmRetry] = useState(false)

  const filters = {
    q: get('q'),
    status: pick(get('status'), NOTIFICATION_FILTERS.status),
    category: pick(get('category'), NOTIFICATION_FILTERS.category),
    templateKey: templateOptions.length
      ? pick(get('templateKey'), templateOptions)
      : get('templateKey'),
    from: isDate(get('from')) ? get('from') : '',
    to: isDate(get('to')) ? get('to') : '',
    // Set by links from elsewhere (e.g. an announcement's emails).
    relatedType: /^[a-z_]{1,40}$/.test(get('relatedType')) ? get('relatedType') : '',
    relatedId: /^[0-9a-f-]{36}$/i.test(get('relatedId')) ? get('relatedId') : '',
  }
  const rangeError = Boolean(filters.from && filters.to && filters.from > filters.to)
  const hasFilters = Object.values(filters).some(Boolean)
  const apiFilters = compact({
    ...filters,
    from: filters.from ? zonedStartOfDayISO(filters.from, timeZone) : undefined,
    to: filters.to ? zonedStartOfDayISO(filters.to, timeZone, 1) : undefined,
  })
  const params = { ...apiFilters, page: getPage(), pageSize: 20 }
  const { data, isPending, isError, error, refetch, isFetching } = useNotifications(params, {
    enabled: !rangeError,
  })
  const openId = get('email') || null
  const open = (id) => update({ email: id }, { resetPage: false })

  const total = summary.data?.total
  const week = summary.data?.lastSevenDays
  const setStatus = (status) => update({ status: filters.status === status ? null : status })

  const onRun = async () => {
    try {
      const r = await runNow.mutateAsync()
      const queued = r.reminders.ran
        ? (r.reminders.courses ?? 0) + (r.reminders.certificates ?? 0) + (r.reminders.retakes ?? 0)
        : 0
      toast.success(
        `${queued} reminder${queued === 1 ? '' : 's'} queued · ${r.sent} sent${r.failed ? ` · ${r.failed} failed` : ''}`,
      )
    } catch (err) {
      toastApiError(err)
    }
  }

  const columns = 5
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load the email log" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No emails match these filters' : 'No emails yet'}
      description={
        hasFilters
          ? 'Try a different search or clear the filters.'
          : 'Emails appear here as soon as the platform queues them.'
      }
    />
  ) : null

  return (
    <>
      <PageHeader
        title="Emails"
        description="Every email the platform sends, with what happened to it. Failed emails are retried automatically, then wait here for you."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/emails/templates">
                <Mails aria-hidden="true" /> Templates and reminders
              </Link>
            </Button>
            {canManage && (
              <Button
                variant="outline"
                onClick={onRun}
                disabled={runNow.isPending}
                aria-busy={runNow.isPending}
              >
                {runNow.isPending ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Play aria-hidden="true" />
                )}
                Run now
              </Button>
            )}
            <ExportCsvButton
              exportFn={exportNotifications}
              params={apiFilters}
              fallbackName="emails.csv"
            />
          </>
        }
      />
      <DeliveryNote />

      <div
        className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label="Email counts"
        role="group"
      >
        <CountCard
          label="Waiting to send"
          value={total ? total.queued + total.sending : undefined}
          active={filters.status === 'queued'}
          onClick={() => setStatus('queued')}
        />
        <CountCard
          label="Sent"
          value={total?.sent}
          hint={week ? `${week.sent} in the last 7 days` : undefined}
          tone="text-success"
          active={filters.status === 'sent'}
          onClick={() => setStatus('sent')}
        />
        <CountCard
          label="Failed"
          value={total?.failed}
          tone={total?.failed ? 'text-destructive' : undefined}
          active={filters.status === 'failed'}
          onClick={() => setStatus('failed')}
        >
          {canManage && Boolean(total?.failed) && (
            <Button
              size="sm"
              variant="outline"
              className="w-fit"
              onClick={() => setConfirmRetry(true)}
            >
              <RotateCcw aria-hidden="true" /> Retry all
            </Button>
          )}
        </CountCard>
        <CountCard
          label="Not sent on purpose"
          value={total?.skipped}
          hint="Switched off, or the student opted out"
          tone={total?.skipped ? 'text-warning' : undefined}
          active={filters.status === 'skipped'}
          onClick={() => setStatus('skipped')}
        />
      </div>
      {summary.data && (
        <p className="mb-4 text-sm text-muted-foreground">
          Reminders last checked:{' '}
          <FormattedDate value={summary.data.remindersRanAt} fallback="not yet" />
        </p>
      )}

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter emails"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search emails by address, name or subject"
            placeholder="Address, name or subject"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="Any status"
          options={NOTIFICATION_FILTERS.status}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          id="filter-category"
          label="Type"
          value={filters.category}
          allLabel="All types"
          options={NOTIFICATION_FILTERS.category}
          onChange={(category) => update({ category })}
        />
        <FilterSelect
          id="filter-template"
          label="Email"
          value={filters.templateKey}
          allLabel="All emails"
          options={templateOptions}
          onChange={(templateKey) => update({ templateKey })}
          className="col-span-2 sm:col-auto"
        />
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
            From
          </Label>
          <Input
            id="filter-from"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update({ from: e.target.value })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'range-error' : undefined}
          />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
            To (inclusive)
          </Label>
          <Input
            id="filter-to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update({ to: e.target.value })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'range-error' : undefined}
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() =>
              update({
                q: null,
                status: null,
                category: null,
                templateKey: null,
                from: null,
                to: null,
                relatedType: null,
                relatedId: null,
              })
            }
          >
            Clear filters
          </Button>
        )}
      </div>

      {filters.relatedId && (
        <p className="mb-4 text-sm text-muted-foreground">
          Showing the emails of one{' '}
          {filters.relatedType === 'announcement' ? 'announcement' : 'item'}.{' '}
          <button
            type="button"
            className="touch-target text-primary underline-offset-4 hover:underline"
            onClick={() => update({ relatedType: null, relatedId: null })}
          >
            Show all emails
          </button>
        </p>
      )}
      {rangeError ? (
        <p id="range-error" role="alert" className="mb-4 text-sm font-medium text-destructive">
          The “from” date must be on or before the “to” date.
        </p>
      ) : (
        <>
          <MobileList label="Emails" isPending={isPending} state={state} busy={isFetching}>
            {data?.data.map((n) => (
              <MobileListItem key={n.id}>
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <NotificationStatusBadge status={n.status} />
                  <span className="text-sm text-muted-foreground">
                    <FormattedDate value={n.createdAt} />
                  </span>
                </span>
                <SubjectButton email={n} onOpen={() => open(n.id)} />
                <span className="text-sm wrap-anywhere">
                  {n.to}
                  {n.user?.name && <span className="text-muted-foreground"> · {n.user.name}</span>}
                </span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {n.templateName}
                  {n.isTest && <TestBadge />}
                </span>
                {(n.skipReasonText || (n.status !== 'sent' && n.lastError)) && (
                  <span
                    className={cn(
                      'text-sm wrap-anywhere',
                      n.status === 'failed' ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {n.skipReasonText ?? n.lastError}
                  </span>
                )}
              </MobileListItem>
            ))}
          </MobileList>

          <div className="hidden min-w-0 rounded-lg border md:block" aria-busy={isFetching}>
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-40">Queued</TableHead>
                  <TableHead className="w-56">To</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="w-44">Status</TableHead>
                  <TableHead className="hidden w-28 lg:table-cell">Tries</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPending ? (
                  <TableSkeletonRows columns={columns} />
                ) : state ? (
                  <TableMessageRow columns={columns}>{state}</TableMessageRow>
                ) : (
                  data.data.map((n) => (
                    <TableRow key={n.id}>
                      <TableCell className="whitespace-nowrap">
                        <FormattedDate value={n.createdAt} />
                      </TableCell>
                      <TableCell>
                        <span className="block truncate" title={n.to}>
                          {n.to}
                        </span>
                        {n.user?.name && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {n.user.name}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <SubjectButton email={n} onOpen={() => open(n.id)} />
                        <span className="flex items-center gap-2 truncate text-xs text-muted-foreground">
                          {n.templateName}
                          {n.isTest && <TestBadge />}
                        </span>
                      </TableCell>
                      <TableCell>
                        <NotificationStatusBadge status={n.status} />
                        {(n.skipReasonText || (n.status !== 'sent' && n.lastError)) && (
                          <span
                            className={cn(
                              'mt-0.5 block truncate text-xs',
                              n.status === 'failed' ? 'text-destructive' : 'text-muted-foreground',
                            )}
                            title={n.skipReasonText ?? n.lastError ?? undefined}
                          >
                            {n.skipReasonText ?? n.lastError}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap lg:table-cell">
                        {triesText(n)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <Pagination
            pagination={data?.pagination}
            onPageChange={(page) => update({ page }, { resetPage: false })}
            itemLabel="emails"
          />
        </>
      )}

      <EmailDetailDialog
        id={openId}
        onOpenChange={(o) => !o && update({ email: null }, { resetPage: false })}
      />
      <ConfirmDialog
        open={confirmRetry}
        onOpenChange={setConfirmRetry}
        title="Retry every failed email?"
        description="Each failed email that can still be sent is queued again with a fresh set of tries. Emails with an expired one-time link are left as they are."
        confirmLabel="Retry all"
        pending={retryFailed.isPending}
        onConfirm={async () => {
          try {
            const { category, templateKey, q, from, to, relatedType, relatedId } = apiFilters
            const r = await retryFailed.mutateAsync(
              compact({ category, templateKey, q, from, to, relatedType, relatedId }),
            )
            toast.success(`${r.retried} email${r.retried === 1 ? '' : 's'} queued again`)
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
