import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Info, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { usePermission } from '@/auth/usePermission'
import { EmptyState, ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useCourses } from '@/features/courses/hooks'
import { useSetUserCourses, useUserCourses } from './hooks'

const linkClass = 'touch-target font-medium text-primary underline-offset-4 hover:underline'
const STATUS = { draft: 'Draft', published: 'Published', archived: 'Archived' }

/** Tick the courses the staff member works on. */
function EditCourses({ userId, assigned, onDone }) {
  const { data, isPending } = useCourses({ sort: 'title', pageSize: 100 })
  const save = useSetUserCourses(userId)
  const [selected, setSelected] = useState(() => new Set(assigned.map((c) => c.id)))
  const toggle = (id, on) =>
    setSelected((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const onSave = async () => {
    try {
      await save.mutateAsync([...selected])
      toast.success('Assigned courses saved')
      onDone()
    } catch (error) {
      toastApiError(error)
    }
  }

  if (isPending) return <Skeleton className="h-32" />
  const courses = data?.data ?? []
  return (
    <div className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Courses</legend>
        {courses.map((c) => (
          <div key={c.id} className="flex items-center gap-2">
            <Checkbox
              id={`staff-course-${c.id}`}
              checked={selected.has(c.id)}
              onCheckedChange={(v) => toggle(c.id, v === true)}
              disabled={save.isPending}
            />
            <Label htmlFor={`staff-course-${c.id}`} className="font-normal">
              {c.title ?? c.slug}
              {c.status !== 'published' && (
                <span className="text-xs text-muted-foreground"> ({STATUS[c.status]})</span>
              )}
            </Label>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onSave} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/**
 * Courses a staff member is assigned to.
 * @param {{ user: import('@/api/types').User, canManage: boolean }} props
 */
export function StaffCourses({ user, canManage }) {
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  const { data, isPending, isError, error, refetch } = useUserCourses(user.id)
  const [editing, setEditing] = useState(false)

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="grid gap-1.5">
          <CardTitle className="text-base">Assigned courses</CardTitle>
          <CardDescription>
            {user.limitedToAssignedCourses
              ? `${user.firstName}’s role is limited to assigned courses: they only see these courses and their students.`
              : `${user.firstName}’s role covers every course, so this list is for information (for example, who teaches what).`}
          </CardDescription>
        </div>
        {canManage && !editing && !isPending && !isError && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil aria-hidden="true" /> Change
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {isError ? (
          <ErrorState error={error} onRetry={() => refetch()} title="Could not load courses" />
        ) : isPending ? (
          <Skeleton className="h-20" />
        ) : editing ? (
          <EditCourses userId={user.id} assigned={data} onDone={() => setEditing(false)} />
        ) : data.length === 0 ? (
          <EmptyState
            title="No courses assigned"
            description={
              user.limitedToAssignedCourses
                ? 'Until you assign a course they won’t see any courses, students or results.'
                : undefined
            }
          />
        ) : (
          <ul className="grid gap-2">
            {data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline gap-2">
                {canReadCourses ? (
                  <Link to={`/courses/${c.id}?tab=staff`} className={linkClass}>
                    {c.title}
                  </Link>
                ) : (
                  <span className="font-medium">{c.title}</span>
                )}
                {c.status !== 'published' && (
                  <span className="text-xs text-muted-foreground">{STATUS[c.status]}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {user.limitedToAssignedCourses && !canManage && (
          <Alert className="mt-4">
            <Info aria-hidden="true" />
            <AlertDescription>Someone who can manage users can change these.</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
