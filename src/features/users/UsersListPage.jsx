import { useState } from 'react'
import { Link } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { exportUsers } from '@/api/endpoints/users'
import { Can } from '@/auth/Can'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { RoleBadge, StatusBadge } from '@/components/badges'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { DATE_ONLY } from '@/lib/dates'
import { Permissions } from '@/lib/permissions'
import { InviteUserDialog } from './InviteUserDialog'
import { useUsers } from './hooks'
import { useRoles } from '@/features/roles/hooks'

const STATUS_FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Invited (pending)' },
  { value: 'inactive', label: 'Deactivated' },
]
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name' },
  { value: 'lastLogin', label: 'Last login' },
]
const COLUMNS = 6

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

export function UsersListPage() {
  const { get, getPage, update } = useUrlParams()
  const [inviteOpen, setInviteOpen] = useState(false)
  const { data: roles } = useRoles()
  const roleFilters = (roles ?? []).map((r) => ({ value: r.name, label: r.label }))

  const filters = {
    q: get('q'),
    // Until the roles load, trust a well-formed key from the URL (e.g. a "See who" link).
    role: roles
      ? pick(get('role'), roleFilters)
      : /^[a-z0-9_]{1,50}$/.test(get('role'))
        ? get('role')
        : '',
    status: pick(get('status'), STATUS_FILTERS),
    sort: pick(get('sort'), SORTS) || 'newest',
  }
  const page = getPage()
  const params = compact({ ...filters, page, pageSize: 20 })
  const { data, isPending, isError, error, refetch, isFetching } = useUsers(params)
  const hasFilters = Boolean(filters.q || filters.role || filters.status)

  // Shown by both the phone card list and the table instead of rows.
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load users" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No users match these filters' : 'No users yet'}
      description={hasFilters ? 'Try a different search or clear the filters.' : undefined}
    />
  ) : null

  return (
    <>
      <PageHeader
        title="Users"
        description="Admins, instructors and students."
        actions={
          <>
            <ExportCsvButton
              exportFn={exportUsers}
              params={compact(filters)}
              fallbackName="users.csv"
              label={filters.role === 'student' ? 'Export students' : 'Export CSV'}
            />
            <Can permission={Permissions.USERS_MANAGE}>
              <Button onClick={() => setInviteOpen(true)}>
                <UserPlus aria-hidden="true" /> Invite user
              </Button>
            </Can>
          </>
        }
      />

      {/* Two columns on phones; one wrapping row from `sm` up. */}
      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter users"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search users by name or email"
            placeholder="Name or email"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-role"
          label="Role"
          value={filters.role}
          allLabel="All roles"
          options={roleFilters}
          onChange={(role) => update({ role })}
        />
        <FilterSelect
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="All statuses"
          options={STATUS_FILTERS}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          id="sort"
          label="Sort by"
          value={filters.sort}
          options={SORTS}
          onChange={(sort) => update({ sort: sort === 'newest' ? null : sort })}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() => update({ q: null, role: null, status: null })}
          >
            Clear filters
          </Button>
        )}
      </div>

      <MobileList label="Users" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((user) => (
          <MobileListItem key={user.id} to={`/users/${user.id}`}>
            <span className="font-medium wrap-anywhere">
              {user.firstName} {user.lastName}
            </span>
            <span className="text-sm text-muted-foreground wrap-anywhere">{user.email}</span>
            <span className="flex flex-wrap items-center gap-2">
              <RoleBadge role={user.role} label={user.roleLabel} />
              <StatusBadge status={user.status} />
            </span>
            <span className="text-xs text-muted-foreground">
              Last login: <FormattedDate value={user.lastLoginAt} fallback="Never" />
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden xl:table-cell">Last login</TableHead>
              <TableHead className="hidden xl:table-cell">Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={COLUMNS} />
            ) : state ? (
              <TableMessageRow columns={COLUMNS}>{state}</TableMessageRow>
            ) : (
              data.data.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="max-w-56 font-medium">
                    <Link
                      to={`/users/${user.id}`}
                      className="touch-target block truncate text-primary underline-offset-4 hover:underline focus-visible:underline"
                    >
                      {user.firstName} {user.lastName}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-64 truncate" title={user.email}>
                    {user.email}
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={user.role} label={user.roleLabel} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={user.status} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <FormattedDate value={user.lastLoginAt} fallback="Never" />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <FormattedDate value={user.createdAt} options={DATE_ONLY} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        pagination={data?.pagination}
        onPageChange={(next) => update({ page: next }, { resetPage: false })}
        itemLabel="users"
      />

      <InviteUserDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </>
  )
}
