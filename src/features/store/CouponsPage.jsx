import { useState } from 'react'
import { toast } from 'sonner'
import { MoreHorizontal, Plus } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { CouponStateBadge } from '@/components/storeBadges'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DATE_ONLY } from '@/lib/dates'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { discountLabel, redemptionsLabel } from '@/lib/store'
import { useCourses } from '@/features/courses/hooks'
import { CouponDialog } from './CouponDialog'
import { useCoupons, useDeleteCoupon, useSaveCoupon } from './hooks'

/** "Every course", or the course names. */
function AppliesTo({ coupon, courseTitles }) {
  if (!coupon.courseIds?.length) return <span>Every course</span>
  const names = coupon.courseIds.map((id) => courseTitles.get(id) ?? 'Removed course')
  return (
    <span className="wrap-anywhere" title={names.join(', ')}>
      {names.length <= 2 ? names.join(', ') : `${names[0]} + ${names.length - 1} more`}
    </span>
  )
}

/** "1 Jul 2026 – 31 Jul 2026", "From 1 Jul 2026", "Until …", "Any time". */
function Dates({ coupon }) {
  // `endsAt` is the start of the day after the last day.
  const lastDay = coupon.endsAt
    ? new Date(new Date(coupon.endsAt).getTime() - 1).toISOString()
    : null
  if (!coupon.startsAt && !lastDay) return <span className="text-muted-foreground">Any time</span>
  return (
    <span>
      {coupon.startsAt ? <FormattedDate value={coupon.startsAt} options={DATE_ONLY} /> : 'Until'}
      {coupon.startsAt && lastDay && ' – '}
      {lastDay && <FormattedDate value={lastDay} options={DATE_ONLY} />}
      {coupon.startsAt && !lastDay && ' onwards'}
    </span>
  )
}

/** `/coupons`: discount codes students enter at checkout. */
export function CouponsPage() {
  const canManage = usePermission(Permissions.PAYMENTS_MANAGE)
  const { data, isPending, isError, error, refetch, isFetching } = useCoupons()
  const { data: courseData } = useCourses({ sort: 'title', pageSize: 100 })
  const courseTitles = new Map((courseData?.data ?? []).map((c) => [c.id, c.title ?? c.slug]))
  const [editing, setEditing] = useState(
    /** @type {{ coupon: import('@/api/types').Coupon | null } | null} */ (null),
  )
  const [deleting, setDeleting] = useState(
    /** @type {import('@/api/types').Coupon | null} */ (null),
  )
  const save = useSaveCoupon()
  const remove = useDeleteCoupon()

  const setActive = async (coupon, isActive) => {
    try {
      await save.mutateAsync({ id: coupon.id, body: { isActive } })
      toast.success(isActive ? `${coupon.code} switched on` : `${coupon.code} switched off`)
    } catch (err) {
      toastApiError(err)
    }
  }

  const onDelete = async () => {
    try {
      await remove.mutateAsync(deleting.id)
      toast.success(`Coupon ${deleting.code} deleted`)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === ErrorCodes.COUPON_USED) {
        toast.error(
          'This coupon was used in orders, so it’s kept for their history. Switch it off instead.',
        )
        setDeleting(null)
      } else toastApiError(err)
      throw err
    }
  }

  const coupons = data?.data ?? []
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load coupons" />
  ) : data && coupons.length === 0 ? (
    <EmptyState
      title="No coupons yet"
      description={
        canManage ? 'Create a code for a sale, a newsletter or a first-purchase offer.' : undefined
      }
    />
  ) : null

  const actions = (c) =>
    canManage && (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="touch-target"
            aria-label={`Actions for ${c.code}`}
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing({ coupon: c })}>Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setActive(c, !c.isActive)}>
            {c.isActive ? 'Switch off' : 'Switch on'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={(c.redemptions ?? 0) > 0}
            onSelect={() => setDeleting(c)}
          >
            {(c.redemptions ?? 0) > 0 ? 'Used: can’t delete' : 'Delete'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )

  const columns = canManage ? 7 : 6

  return (
    <>
      <PageHeader
        title="Coupons"
        description="Discount codes students enter in their cart before paying online."
        actions={
          canManage && (
            <Button onClick={() => setEditing({ coupon: null })}>
              <Plus aria-hidden="true" /> New coupon
            </Button>
          )
        }
      />

      <MobileList label="Coupons" isPending={isPending} state={state} busy={isFetching}>
        {coupons.map((c) => (
          <MobileListItem key={c.id}>
            <span className="flex items-start justify-between gap-2">
              <span className="grid min-w-0">
                <span className="font-mono font-semibold wrap-anywhere">{c.code}</span>
                <span className="text-sm">{discountLabel(c)}</span>
              </span>
              <span className="flex items-center gap-1">
                <CouponStateBadge coupon={c} />
                {actions(c)}
              </span>
            </span>
            {c.description && (
              <span className="text-sm text-muted-foreground wrap-anywhere">{c.description}</span>
            )}
            <span className="text-sm">
              <AppliesTo coupon={c} courseTitles={courseTitles} />
              {c.newCustomersOnly && (
                <span className="text-muted-foreground"> · first purchase only</span>
              )}
            </span>
            <span className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
              <Dates coupon={c} />
              <span>{redemptionsLabel(c)}</span>
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden min-w-0 rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Applies to</TableHead>
              <TableHead className="hidden lg:table-cell">Dates</TableHead>
              <TableHead className="text-right">Used</TableHead>
              <TableHead>Status</TableHead>
              {canManage && (
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              coupons.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="max-w-56">
                    <span className="block font-mono font-semibold">{c.code}</span>
                    {c.description && (
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={c.description}
                      >
                        {c.description}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{discountLabel(c)}</TableCell>
                  <TableCell className="max-w-56">
                    <span className="block truncate">
                      <AppliesTo coupon={c} courseTitles={courseTitles} />
                    </span>
                    {c.newCustomersOnly && (
                      <span className="block text-xs text-muted-foreground">
                        First purchase only
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    <Dates coupon={c} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {redemptionsLabel(c)}
                  </TableCell>
                  <TableCell>
                    <CouponStateBadge coupon={c} />
                  </TableCell>
                  {canManage && <TableCell className="text-right">{actions(c)}</TableCell>}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <CouponDialog
        open={Boolean(editing)}
        coupon={editing?.coupon ?? null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.code ?? 'coupon'}?`}
        description="The code stops working straight away. This can’t be undone."
        confirmLabel="Delete coupon"
        onConfirm={onDelete}
        pending={remove.isPending}
        destructive
      />
    </>
  )
}
