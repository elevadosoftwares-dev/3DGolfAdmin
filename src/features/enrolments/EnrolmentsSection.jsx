import { useState } from 'react'
import { Link } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { exportEnrolments } from '@/api/endpoints/enrolments'
import { Can } from '@/auth/Can'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { Button } from '@/components/ui/button'
import { pickTitle } from '@/lib/content'
import { Permissions } from '@/lib/permissions'
import { EnrolDialog } from './EnrolDialog'
import { EnrolmentList } from './EnrolmentList'

/**
 * A student's courses (user page → Courses tab).
 * @param {{ student: import('@/api/types').User }} props
 */
export function StudentEnrolments({ student }) {
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const inactive = student.status === 'inactive'
  return (
    <section className="grid gap-4" aria-label="Courses">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {inactive
            ? 'This account is deactivated, so the student cannot log in to use these courses.'
            : 'Courses this student can access, with their progress.'}
        </p>
        <Can permission={Permissions.ENROLMENTS_MANAGE}>
          <Button onClick={() => setOpen(true)}>
            <UserPlus aria-hidden="true" /> Enrol in a course
          </Button>
        </Can>
      </div>
      <EnrolmentList
        params={{ userId: student.id, page, pageSize: 10 }}
        onPageChange={setPage}
        showStudent={false}
        emptyTitle="Not enrolled in any course"
      />
      <EnrolDialog open={open} onOpenChange={setOpen} student={student} />
    </section>
  )
}

/**
 * Students of one course (course editor → Students tab).
 * @param {{ course: import('@/api/types').CourseDetail, lang: string }} props
 */
export function CourseEnrolments({ course, lang }) {
  const title =
    pickTitle(course.translations, lang, course.fallbackLanguageCode)?.title ?? course.slug
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const canEnrol = course.status === 'published'
  return (
    <section className="grid gap-4" aria-label="Students">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {course.status === 'draft' ? (
            'Publish the course to enrol students.'
          ) : course.status === 'archived' ? (
            'Archived: no new students. Enrolled students keep access until their expiry.'
          ) : (
            <>
              Everyone with access to this course.{' '}
              <Link
                className="touch-target text-primary hover:underline"
                to={`/enrolments?courseId=${course.id}`}
              >
                Filter and sort on the Enrolments page
              </Link>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <ExportCsvButton
            exportFn={exportEnrolments}
            params={{ courseId: course.id }}
            fallbackName={`${course.slug}-enrolments.csv`}
          />
          {canEnrol && (
            <Can permission={Permissions.ENROLMENTS_MANAGE}>
              <Button onClick={() => setOpen(true)}>
                <UserPlus aria-hidden="true" /> Enrol student
              </Button>
            </Can>
          )}
        </div>
      </div>
      <EnrolmentList
        params={{ courseId: course.id, page, pageSize: 10 }}
        onPageChange={setPage}
        showCourse={false}
        emptyTitle="No students yet"
      />
      <EnrolDialog
        open={open}
        onOpenChange={setOpen}
        course={{ id: course.id, title, accessDurationDays: course.accessDurationDays }}
      />
    </section>
  )
}
