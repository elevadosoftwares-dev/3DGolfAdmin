import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Info, UserMinus, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { usePermission } from '@/auth/usePermission'
import { RoleBadge, StatusBadge } from '@/components/badges'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { EmptyState, ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DATE_ONLY } from '@/lib/dates'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useUsers } from '@/features/users/hooks'
import { useCourseStaff, useSetCourseStaff } from './hooks'

const linkClass = 'touch-target font-medium text-primary underline-offset-4 hover:underline'
const fullName = (u) => `${u.firstName} ${u.lastName}`.trim() || u.email

/** Pick a staff member who isn't on the course yet. */
function AddStaff({ courseId, staff }) {
  const [userId, setUserId] = useState('')
  const set = useSetCourseStaff(courseId)
  const { data, isPending } = useUsers({
    role: 'staff',
    status: 'active',
    sort: 'name',
    pageSize: 100,
  })
  const options = (data?.data ?? [])
    .filter((u) => u.role !== 'admin' && !staff.some((s) => s.id === u.id))
    .map((u) => ({ value: u.id, label: `${fullName(u)} (${u.roleLabel ?? u.role})` }))

  const onAdd = async () => {
    if (!userId) return
    try {
      await set.mutateAsync([...staff.map((s) => s.id), userId])
      toast.success(`${options.find((o) => o.value === userId)?.label ?? 'Staff member'} assigned`)
      setUserId('')
    } catch (error) {
      toastApiError(error)
    }
  }

  if (!isPending && options.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Every staff member is already assigned. Invite instructors from{' '}
        <Link to="/users" className={linkClass}>
          Users
        </Link>
        .
      </p>
    )
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <FilterSelect
        id="add-course-staff"
        label="Assign someone"
        value={userId}
        allLabel={isPending ? 'Loading…' : 'Choose a staff member'}
        options={options}
        onChange={setUserId}
        className="w-full sm:w-80"
        triggerClassName="w-full"
      />
      <Button onClick={onAdd} disabled={!userId || set.isPending}>
        <UserPlus aria-hidden="true" /> Assign
      </Button>
    </div>
  )
}

/** `?tab=staff`: instructors and other staff assigned to the course. */
export function CourseStaffTab({ course }) {
  const canManage = usePermission(Permissions.USERS_MANAGE)
  const { data: staff, isPending, isError, error, refetch } = useCourseStaff(course.id)
  const set = useSetCourseStaff(course.id)

  const remove = async (member) => {
    try {
      await set.mutateAsync(staff.filter((s) => s.id !== member.id).map((s) => s.id))
      toast.success(`${fullName(member)} removed from this course`)
    } catch (err) {
      toastApiError(err)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Instructors</CardTitle>
        <CardDescription>
          Staff whose role is limited to assigned courses (like Instructor) only see the courses
          they are assigned to, and only those courses’ students, results and reports. What they can
          do there (edit content, set assessments, grade, post announcements) comes from their role
          in Roles & permissions.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {isError ? (
          <ErrorState error={error} onRetry={() => refetch()} title="Could not load staff" />
        ) : isPending ? (
          <div className="grid gap-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : staff.length === 0 ? (
          <EmptyState
            title="Nobody is assigned yet"
            description="Admins and staff whose role covers every course can already work on it."
          />
        ) : (
          <ul className="grid gap-2">
            {staff.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
              >
                <span className="grid min-w-0">
                  <Link to={`/users/${member.id}`} className={`${linkClass} wrap-anywhere`}>
                    {fullName(member)}
                  </Link>
                  <span className="text-sm text-muted-foreground wrap-anywhere">
                    {member.email}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <RoleBadge role={member.role} label={member.roleLabel} />
                    {member.status !== 'active' && <StatusBadge status={member.status} />}
                    {!member.limitedToAssigned && <span>Role sees every course</span>}
                    <span>
                      Assigned <FormattedDate value={member.assignedAt} options={DATE_ONLY} />
                    </span>
                  </span>
                </span>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(member)}
                    disabled={set.isPending}
                    aria-label={`Remove ${fullName(member)} from this course`}
                  >
                    <UserMinus aria-hidden="true" /> Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canManage && !isPending && !isError && <AddStaff courseId={course.id} staff={staff} />}
        {!canManage && (
          <Alert>
            <Info aria-hidden="true" />
            <AlertDescription>
              Someone who can manage users can change who is assigned.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
