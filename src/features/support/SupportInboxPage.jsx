import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Settings } from 'lucide-react'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { TicketPriorityBadge, TicketStatusBadge } from '@/components/supportBadges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import {
  categoryLabel,
  formatWaiting,
  INBOX_SORTS,
  INBOX_TABS,
  SUPPORT_CATEGORY_OPTIONS,
  waitingTime,
} from '@/lib/support'
import { useSupportStaff, useSupportSummary, useTickets } from './hooks'
import { SupportSettingsDialog } from './SupportSettingsDialog'

const pick = (value, options, fallback = '') =>
  options.some((o) => o.value === value) ? value : fallback
const linkClass =
  'touch-target font-medium text-primary underline-offset-4 hover:underline focus-visible:underline'

/** Waiting time for requests the team hasn't answered, red after a day. */
function Waiting({ ticket }) {
  const w = waitingTime(ticket)
  if (!w) return null
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs ${w.overdue ? 'font-medium text-destructive' : 'text-muted-foreground'}`}
    >
      <Clock className="size-3" aria-hidden="true" />
      Waiting {formatWaiting(w.hours)}
    </span>
  )
}

/** Tab label with its count. */
function TabCount({ label, count }) {
  return (
    <>
      {label}
      {count > 0 && (
        <Badge variant="secondary" className="ml-1.5 h-5 min-w-5 px-1.5 tabular-nums">
          {count}
        </Badge>
      )}
    </>
  )
}

/** `/support`: help requests from students, the ones waiting longest first. */
export function SupportInboxPage() {
  const { get, getPage, update } = useUrlParams()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const summary = useSupportSummary().data
  const staff = useSupportStaff().data ?? []
  const assignedOptions = [
    { value: 'me', label: 'Assigned to me' },
    { value: 'unassigned', label: 'Not assigned' },
    ...staff.map((s) => ({ value: s.id, label: `${s.firstName} ${s.lastName}`.trim() })),
  ]

  const status = pick(get('status'), INBOX_TABS, 'open')
  const filters = {
    q: get('q'),
    category: pick(get('category'), SUPPORT_CATEGORY_OPTIONS),
    assigned: pick(get('assigned'), assignedOptions),
    sort: pick(get('sort'), INBOX_SORTS, status === 'resolved' ? 'updated' : 'waiting'),
  }
  const hasFilters = Boolean(filters.q || filters.category || filters.assigned)
  const params = { ...compact({ ...filters, status }), page: getPage(), pageSize: 20 }
  const { data, isPending, isError, error, refetch, isFetching } = useTickets(params)

  const counts = {
    open: summary?.open ?? 0,
    answered: summary?.answered ?? 0,
    active: (summary?.open ?? 0) + (summary?.answered ?? 0),
  }

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load help requests" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No requests match these filters' : 'Nothing here'}
      description={
        hasFilters
          ? 'Try a different search or clear the filters.'
          : status === 'open'
            ? 'Every request has an answer. New requests from students appear here.'
            : 'Requests appear here when students contact support from the app.'
      }
    />
  ) : null
  const columns = 5

  return (
    <>
      <PageHeader
        title="Support"
        description="Help requests from students. Your replies are emailed to them and shown in the app."
        actions={
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <Settings aria-hidden="true" /> Contact details & alerts
          </Button>
        }
      />
      <SupportSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />

      {summary?.dataRequests > 0 && (
        <p className="mb-4 text-sm">
          <Badge variant="outline" className="mr-2 border-transparent bg-warning-soft text-warning">
            {summary.dataRequests}
          </Badge>
          open personal data {summary.dataRequests === 1 ? 'request' : 'requests'} —{' '}
          <button
            type="button"
            className="font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => update({ status: 'active', category: 'data_request' })}
          >
            show
          </button>
          . Answer these within one month.
        </p>
      )}

      <Tabs value={status} onValueChange={(value) => update({ status: value, sort: null })}>
        <TabsList className="mb-4 grid h-auto w-full grid-cols-2 gap-1 sm:inline-flex sm:w-fit sm:gap-0">
          {INBOX_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-8">
              <TabCount label={t.label} count={counts[t.value] ?? 0} />
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter help requests"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search requests by number, subject, student name or email"
            placeholder="Number, subject, name or email"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-category"
          label="Topic"
          value={filters.category}
          allLabel="All topics"
          options={SUPPORT_CATEGORY_OPTIONS}
          onChange={(category) => update({ category })}
        />
        <FilterSelect
          id="filter-assigned"
          label="Assigned to"
          value={filters.assigned}
          allLabel="Anyone"
          options={assignedOptions}
          onChange={(assigned) => update({ assigned })}
        />
        <FilterSelect
          id="filter-sort"
          label="Sort"
          value={filters.sort}
          options={INBOX_SORTS}
          onChange={(sort) => update({ sort })}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, category: null, assigned: null })}
          >
            Clear filters
          </Button>
        )}
      </div>

      <MobileList label="Help requests" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((ticket) => (
          <MobileListItem key={ticket.id} to={`/support/${ticket.id}`}>
            <span className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold wrap-anywhere">{ticket.subject}</span>
              <TicketStatusBadge status={ticket.status} />
            </span>
            <span className="text-sm text-muted-foreground wrap-anywhere">
              {ticket.number} · {ticket.student.name} · {categoryLabel(ticket)}
            </span>
            {ticket.lastMessage && (
              <span className="line-clamp-2 text-sm wrap-anywhere">{ticket.lastMessage}</span>
            )}
            <span className="flex flex-wrap items-center gap-2">
              <TicketPriorityBadge priority={ticket.priority} />
              <Waiting ticket={ticket} />
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden min-w-0 rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Request</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Topic</TableHead>
              <TableHead>Assigned to</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              data.data.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="max-w-96">
                    <Link to={`/support/${ticket.id}`} className={`${linkClass} wrap-anywhere`}>
                      {ticket.subject}
                    </Link>
                    {ticket.lastMessage && (
                      <span
                        className="block truncate text-sm text-muted-foreground"
                        title={ticket.lastMessage}
                      >
                        {ticket.lastMessage}
                      </span>
                    )}
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      {ticket.number} · <FormattedDate value={ticket.lastMessageAt} />
                      <Waiting ticket={ticket} />
                    </span>
                  </TableCell>
                  <TableCell className="max-w-56">
                    <span className="block truncate font-medium">{ticket.student.name}</span>
                    <span
                      className="block truncate text-xs text-muted-foreground"
                      title={ticket.student.email}
                    >
                      {ticket.student.email}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-56">
                    <span className="block">{categoryLabel(ticket)}</span>
                    {ticket.course && (
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={ticket.course.title}
                      >
                        {ticket.course.title}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {ticket.assignedTo?.name ?? (
                      <span className="text-muted-foreground">Not assigned</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      <TicketStatusBadge status={ticket.status} />
                      <TicketPriorityBadge priority={ticket.priority} />
                    </span>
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
        itemLabel="requests"
      />
    </>
  )
}
