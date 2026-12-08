import { toast } from 'sonner'
import { toastApiError } from '@/lib/formErrors'
import { cn } from '@/lib/utils'
import { useUpdateRole } from './hooks'

const CHOICES = [
  {
    value: 'all',
    label: 'Every course',
    help: 'People with this role see all courses, students and results (as far as their access below allows).',
  },
  {
    value: 'assigned',
    label: 'Only courses they are assigned to',
    help: 'For instructors: they only see the courses they are assigned to (course › Instructors), and those courses’ students, results and reports. Orders and coupons are hidden.',
  },
]

/**
 * Which courses a staff role covers.
 * @param {{ role: import('@/api/types').Role, readOnly: boolean, canChooseAll: boolean }} props
 * canChooseAll: false when the viewer is limited to assigned courses themselves
 */
export function CourseScopeSetting({ role, readOnly, canChooseAll }) {
  const update = useUpdateRole()
  const value = role.courseScope ?? 'all'

  const onChange = async (courseScope) => {
    if (courseScope === value) return
    try {
      await update.mutateAsync({ name: role.name, courseScope })
      toast.success(
        courseScope === 'assigned'
          ? `${role.label} now only sees assigned courses`
          : `${role.label} now sees every course`,
      )
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <fieldset
      className="grid gap-2 rounded-xl border bg-card p-4"
      disabled={readOnly || update.isPending}
    >
      <legend className="px-1 text-sm font-semibold">Which courses</legend>
      {CHOICES.map((c) => {
        const disabled = c.value === 'all' && !canChooseAll && value !== 'all'
        return (
          <label
            key={c.value}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5',
              (readOnly || disabled) && 'cursor-default opacity-80',
            )}
          >
            <input
              type="radio"
              name={`course-scope-${role.name}`}
              value={c.value}
              checked={value === c.value}
              disabled={disabled}
              onChange={() => onChange(c.value)}
              className="mt-1 size-4 accent-primary"
            />
            <span className="grid gap-0.5">
              <span className="text-sm font-medium">{c.label}</span>
              <span className="text-sm text-muted-foreground">{c.help}</span>
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
