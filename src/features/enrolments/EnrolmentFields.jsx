import { useDeferredValue, useState } from 'react'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import { useTimeZone } from '@/auth/authContext'
import { FormattedDate } from '@/components/FormattedDate'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DATE_ONLY } from '@/lib/dates'
import { defaultExpiry, personName, todayInZone, addDaysToDate } from '@/lib/enrolments'
import { cn } from '@/lib/utils'
import { useCourses } from '@/features/courses/hooks'
import { useUsers } from '@/features/users/hooks'

/**
 * Searchable student picker (searches the API as you type).
 * Use inside <FormField>, which supplies `id` and the ARIA attributes.
 * @param {object} props
 * @param {{ id: string, firstName: string, lastName: string, email: string } | null} props.value
 * @param {(student: { id: string, firstName: string, lastName: string, email: string }) => void} props.onChange
 * @param {boolean} [props.disabled]
 */
export function StudentPicker({ value, onChange, disabled, ...aria }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search.trim())
  const { data, isFetching } = useUsers({ role: 'student', q: q || undefined, pageSize: 10 })
  const students = open ? (data?.data ?? []) : []

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="h-auto min-h-9 w-full justify-between font-normal"
          {...aria}
        >
          {value ? (
            <span className="grid min-w-0 text-left">
              <span className="truncate">{personName(value)}</span>
              <span className="truncate text-xs text-muted-foreground">{value.email}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Search students by name or email</span>
          )}
          <ChevronsUpDown className="opacity-50" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
        <Command shouldFilter={false} label="Search students">
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder="Name or email…"
            aria-label="Search students"
          />
          <CommandList aria-busy={isFetching}>
            <CommandEmpty>
              {isFetching ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Searching…
                </span>
              ) : (
                'No students found.'
              )}
            </CommandEmpty>
            {students.map((student) => (
              <CommandItem
                key={student.id}
                value={student.id}
                onSelect={() => {
                  onChange(student)
                  setOpen(false)
                }}
              >
                <Check
                  className={cn('size-4', student.id === value?.id ? 'opacity-100' : 'opacity-0')}
                  aria-hidden="true"
                />
                <span className="grid min-w-0">
                  <span className="truncate">{personName(student)}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {student.email}
                    {student.status !== 'active' &&
                      ` · ${student.status === 'pending' ? 'invited' : 'deactivated'}`}
                  </span>
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Published courses (the only ones students can be enrolled in).
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.value course id
 * @param {(course: import('@/api/types').CourseListItem) => void} props.onChange
 */
export function PublishedCourseSelect({ id, value, onChange, ...aria }) {
  const { data, isPending } = useCourses({ status: 'published', sort: 'title', pageSize: 100 })
  const courses = data?.data ?? []
  return (
    <Select
      value={value || undefined}
      onValueChange={(next) => onChange(courses.find((c) => c.id === next))}
      disabled={isPending}
    >
      <SelectTrigger id={id} className="w-full" {...aria}>
        <SelectValue placeholder={isPending ? 'Loading courses…' : 'Choose a published course'} />
      </SelectTrigger>
      <SelectContent>
        {courses.length === 0 && !isPending ? (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">No published courses yet.</p>
        ) : (
          courses.map((course) => (
            <SelectItem key={course.id} value={course.id}>
              {course.title ?? course.slug}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  )
}

/**
 * How long access lasts: course default, until a date, or never.
 * The value is `{ mode, date }`; `date` is `YYYY-MM-DD` in the admin's time zone.
 * @param {object} props
 * @param {string} props.idPrefix
 * @param {{ mode: string, date: string }} props.value
 * @param {(value: { mode: string, date: string }) => void} props.onChange
 * @param {{ value: string, label: string }[]} props.choices
 * @param {number | null} [props.accessDurationDays] for the "course default" hint
 * @param {string} [props.error]
 */
export function ExpiryField({ idPrefix, value, onChange, choices, accessDurationDays, error }) {
  const timeZone = useTimeZone()
  const min = addDaysToDate(todayInZone(timeZone), 1)
  const fallback = defaultExpiry(accessDurationDays)
  const errorId = `${idPrefix}-error`

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1.5 text-sm font-medium">Access</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={`${idPrefix}-mode`} className="text-xs text-muted-foreground">
            Ends
          </Label>
          <Select value={value.mode} onValueChange={(mode) => onChange({ ...value, mode })}>
            <SelectTrigger id={`${idPrefix}-mode`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {choices.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {value.mode === 'date' && (
          <div className="grid gap-1.5">
            <Label htmlFor={`${idPrefix}-date`} className="text-xs text-muted-foreground">
              Last day of access
            </Label>
            <Input
              id={`${idPrefix}-date`}
              type="date"
              min={min}
              value={value.date}
              onChange={(e) => onChange({ ...value, date: e.target.value })}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
            />
          </div>
        )}
      </div>
      {value.mode === 'course' && (
        <p className="text-sm text-muted-foreground">
          {accessDurationDays === undefined ? (
            'Uses the access length set on the course.'
          ) : fallback ? (
            <>
              {accessDurationDays} days, until about{' '}
              <FormattedDate value={fallback} options={DATE_ONLY} />.
            </>
          ) : (
            'This course has no access limit, so access never expires.'
          )}
        </p>
      )}
      {value.mode === 'never' && (
        <p className="text-sm text-muted-foreground">Access never expires.</p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
