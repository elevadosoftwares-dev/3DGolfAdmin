import { Fragment, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES, listAuditLogs } from '@/api/endpoints/audit'
import { queryKeys } from '@/api/queryKeys'
import { useTimeZone } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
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
import { Permissions } from '@/lib/permissions'
import { AuditDiff } from './AuditDiff'
import { actionLabel } from './auditFormat'

const COLUMNS = 5
const ACTION_OPTIONS = AUDIT_ACTIONS.map((a) => ({ value: a, label: `${actionLabel(a)} (${a})` }))
const ENTITY_OPTIONS = AUDIT_ENTITY_TYPES.map((t) => ({
  value: t,
  label: t.charAt(0).toUpperCase() + t.slice(1),
}))
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Long IDs (UUIDs) are shortened for display; the full value is in the tooltip. */
const shortId = (id) => (id.length > 12 ? `${id.slice(0, 8)}…` : id)

/** @param {{ entry: import('@/api/types').AuditLog }} props */
function EntityCell({ entry }) {
  const canReadUsers = usePermission(Permissions.USERS_READ)
  const canReadPayments = usePermission(Permissions.PAYMENTS_READ)
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  const linkTo =
    entry.entityType === 'user' && canReadUsers
      ? `/users/${entry.entityId}`
      : entry.entityType === 'order' && canReadPayments
        ? `/orders/${entry.entityId}`
        : entry.entityType === 'enrolment' && canReadEnrolments
          ? `/enrolments/${entry.entityId}`
          : null
  if (!entry.entityId)
    return <span className="capitalize">{entry.entityType.replaceAll('_', ' ')}</span>
  return (
    <span className="grid justify-items-start">
      <span className="capitalize">{entry.entityType.replaceAll('_', ' ')}</span>
      {linkTo ? (
        <Link
          to={linkTo}
          title={entry.entityId}
          aria-label={`${entry.entityType.replaceAll('_', ' ')} ${entry.entityId}`}
          className="touch-target font-mono text-xs text-primary underline-offset-4 hover:underline"
        >
          {shortId(entry.entityId)}
        </Link>
      ) : (
        <span title={entry.entityId} className="font-mono text-xs text-muted-foreground">
          {shortId(entry.entityId)}
        </span>
      )}
    </span>
  )
}

/** @param {{ entry: import('@/api/types').AuditLog }} props */
function Actor({ entry }) {
  if (!entry.actor) return <span className="text-muted-foreground">Deleted user / system</span>
  return (
    <span className="grid min-w-0">
      <span className="wrap-anywhere">{entry.actor.name}</span>
      <span className="text-xs text-muted-foreground wrap-anywhere">{entry.actor.email}</span>
    </span>
  )
}

/** @param {{ entry: import('@/api/types').AuditLog }} props */
function Details({ entry }) {
  return (
    <div className="grid min-w-0 gap-3">
      <AuditDiff before={entry.before} after={entry.after} />
      <p className="text-xs text-muted-foreground wrap-anywhere">
        IP {entry.ipAddress ?? 'unknown'} · {entry.userAgent ?? 'unknown client'}
      </p>
    </div>
  )
}

export function AuditLogPage() {
  const { get, getPage, update } = useUrlParams()
  const timeZone = useTimeZone()
  const [expanded, setExpanded] = useState(() => new Set())

  const filters = {
    action: get('action'),
    entityType: get('entityType'),
    entityId: get('entityId'),
    from: isDate(get('from')) ? get('from') : '',
    to: isDate(get('to')) ? get('to') : '',
  }
  const rangeError = filters.from && filters.to && filters.from > filters.to
  const page = getPage()

  // Dates are calendar days in the user's time zone; "to" is inclusive in the UI,
  // so send the start of the following day (the API treats `to` as exclusive).
  const params = compact({
    action: filters.action,
    entityType: filters.entityType,
    entityId: filters.entityId,
    from: filters.from ? zonedStartOfDayISO(filters.from, timeZone) : undefined,
    to: filters.to ? zonedStartOfDayISO(filters.to, timeZone, 1) : undefined,
    page,
    pageSize: 20,
  })

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.audit.list(params),
    queryFn: () => listAuditLogs(params),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  })

  const hasFilters = Object.values(filters).some(Boolean)

  // Shown by both the phone card list and the table instead of rows.
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load the audit log" />
  ) : data?.data.length === 0 ? (
    <EmptyState title={hasFilters ? 'No entries match these filters' : 'No audit entries yet'} />
  ) : null
  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <>
      <PageHeader
        title="Audit log"
        description={`A permanent record of sensitive actions. Times are shown in ${timeZone}.`}
      />

      {/* Two columns on phones (dates side by side); one wrapping row from `sm` up. */}
      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter audit log"
      >
        <FilterSelect
          id="filter-action"
          label="Action"
          value={filters.action}
          allLabel="All actions"
          options={ACTION_OPTIONS}
          onChange={(action) => update({ action })}
          className="col-span-2 sm:[&_button]:w-64"
        />
        <FilterSelect
          id="filter-entity-type"
          label="Entity type"
          value={filters.entityType}
          allLabel="All types"
          options={ENTITY_OPTIONS}
          onChange={(entityType) => update({ entityType })}
          className="col-span-2"
        />
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Entity ID
          </span>
          <SearchInput
            label="Entity ID"
            placeholder="e.g. a user ID"
            value={filters.entityId}
            onCommit={(entityId) => update({ entityId }, { replace: true })}
            maxLength={200}
          />
        </div>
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
              update({ action: null, entityType: null, entityId: null, from: null, to: null })
            }
          >
            Clear filters
          </Button>
        )}
      </div>
      {rangeError && (
        <p id="range-error" role="alert" className="mb-4 text-sm font-medium text-destructive">
          The “From” date must be on or before the “To” date.
        </p>
      )}

      {!rangeError && (
        <MobileList label="Audit entries" isPending={isPending} state={state} busy={isFetching}>
          {data?.data.map((entry) => {
            const open = expanded.has(entry.id)
            const detailsId = `audit-${entry.id}-details-m`
            return (
              <MobileListItem key={entry.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="grid min-w-0">
                    <span className="font-medium wrap-anywhere">{actionLabel(entry.action)}</span>
                    <span className="font-mono text-xs text-muted-foreground wrap-anywhere">
                      {entry.action}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    <FormattedDate value={entry.createdAt} />
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="grid min-w-0 gap-0.5">
                    <span className="text-xs text-muted-foreground">Actor</span>
                    <Actor entry={entry} />
                  </div>
                  <div className="grid min-w-0 gap-0.5">
                    <span className="text-xs text-muted-foreground">Entity</span>
                    <EntityCell entry={entry} />
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-self-start"
                  onClick={() => toggle(entry.id)}
                  aria-expanded={open}
                  aria-controls={detailsId}
                >
                  {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                  {open ? 'Hide details' : 'Show details'}
                </Button>
                {open && (
                  <div id={detailsId} className="rounded-md bg-muted/40 p-3">
                    <Details entry={entry} />
                  </div>
                )}
              </MobileListItem>
            )
          })}
        </MobileList>
      )}

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <span className="sr-only">Details</span>
              </TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rangeError ? null : isPending ? (
              <TableSkeletonRows columns={COLUMNS} />
            ) : state ? (
              <TableMessageRow columns={COLUMNS}>{state}</TableMessageRow>
            ) : (
              data.data.map((entry) => {
                const open = expanded.has(entry.id)
                const detailsId = `audit-${entry.id}-details`
                return (
                  <Fragment key={entry.id}>
                    <TableRow data-state={open ? 'selected' : undefined}>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => toggle(entry.id)}
                          aria-expanded={open}
                          aria-controls={detailsId}
                          aria-label={`${open ? 'Hide' : 'Show'} details of ${actionLabel(entry.action)}`}
                        >
                          {open ? (
                            <ChevronDown aria-hidden="true" />
                          ) : (
                            <ChevronRight aria-hidden="true" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <FormattedDate value={entry.createdAt} />
                      </TableCell>
                      <TableCell className="max-w-56 whitespace-normal">
                        <Actor entry={entry} />
                      </TableCell>
                      <TableCell>
                        <span className="grid">
                          <span>{actionLabel(entry.action)}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {entry.action}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <EntityCell entry={entry} />
                      </TableCell>
                    </TableRow>
                    {open && (
                      <TableRow id={detailsId} className="bg-muted/40 hover:bg-muted/40">
                        <TableCell />
                        <TableCell colSpan={COLUMNS - 1} className="whitespace-normal">
                          <div className="py-2">
                            <Details entry={entry} />
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
      {!rangeError && (
        <Pagination
          pagination={data?.pagination}
          onPageChange={(next) => update({ page: next }, { resetPage: false })}
          itemLabel="entries"
        />
      )}
    </>
  )
}
