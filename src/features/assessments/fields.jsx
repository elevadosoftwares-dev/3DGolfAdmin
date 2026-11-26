import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCourses } from '@/features/courses/hooks'

const NONE = '__none__'

/**
 * Any course (drafts included). Use inside <FormField>, which supplies `id` and ARIA.
 * @param {object} props
 * @param {string} [props.id]
 * @param {string} props.value course id, '' for none
 * @param {(id: string) => void} props.onChange
 * @param {string} [props.noneLabel] offer "no course" with this label
 * @param {boolean} [props.disabled]
 */
export function CourseSelect({ id, value, onChange, noneLabel, disabled, ...aria }) {
  const { data, isPending } = useCourses({ sort: 'title', pageSize: 100 })
  const courses = data?.data ?? []
  return (
    <Select
      value={value || (noneLabel ? NONE : undefined)}
      onValueChange={(next) => onChange(next === NONE ? '' : next)}
      disabled={disabled || isPending}
    >
      <SelectTrigger id={id} className="w-full" {...aria}>
        <SelectValue placeholder={isPending ? 'Loading courses…' : 'Choose a course'} />
      </SelectTrigger>
      <SelectContent>
        {noneLabel && <SelectItem value={NONE}>{noneLabel}</SelectItem>}
        {courses.map((course) => (
          <SelectItem key={course.id} value={course.id}>
            {course.title ?? course.slug}
            {course.status !== 'published' && ` (${course.status})`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
