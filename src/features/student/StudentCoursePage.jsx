import { Link, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  Circle,
  CircleDot,
  ClipboardCheck,
  Megaphone,
  PlayCircle,
} from 'lucide-react'
import { toApiError } from '@/api/errors'
import { ProgressBar } from '@/components/enrolmentBadges'
import { ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LESSON_TYPES } from '@/lib/content'
import { DATE_ONLY, formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import {
  useCourseAnnouncements,
  useCourseAssessments,
  useCourseCertificate,
  useStudentCourse,
  useStudentMe,
} from './hooks'
import { placeAssessments } from './learn'
import { Markdown } from './Markdown'
import { CourseCertificateCard } from './StudentCertificate'
import { accessSummary, eligibilityForStudent } from './remaining'
import { BackLink, StudentShell } from './StudentShell'

/** @param {{ status: string }} props */
function LessonIcon({ status }) {
  if (status === 'completed')
    return <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
  if (status === 'in_progress')
    return <CircleDot className="size-5 shrink-0 text-warning" aria-hidden="true" />
  return <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
}

const STATUS_TEXT = { completed: 'Completed', in_progress: 'Started', not_started: 'Not started' }
const rowClass =
  'flex min-h-12 items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent/50 focus-visible:bg-accent/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset'

/** One assessment row in the course outline. */
function AssessmentRow({ courseId, assessment, formatDay }) {
  const passed = assessment.eligibility.status === 'passed'
  return (
    <li>
      <Link to={`/student/courses/${courseId}/assessments/${assessment.id}`} className={rowClass}>
        <ClipboardCheck
          className={cn('size-5 shrink-0', passed ? 'text-success' : 'text-primary')}
          aria-hidden="true"
        />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex flex-wrap items-center gap-2 font-medium wrap-anywhere">
            {assessment.title}
            <Badge variant="outline" className="font-normal">
              {assessment.isRequired ? 'Required' : 'Optional'}
            </Badge>
          </span>
          <span className={cn('text-xs text-muted-foreground', passed && 'text-success')}>
            {eligibilityForStudent(assessment.eligibility, formatDay)}
          </span>
        </span>
      </Link>
    </li>
  )
}

/** `/student/courses/:courseId`: the course outline with progress and where to continue. */
/** Announcements staff posted on the course: the newest one, older ones folded away. */
function Announcements({ items, formatDay }) {
  if (!items.length) return null
  const [first, ...older] = items
  const item = (a) => (
    <li key={a.id} className="grid gap-1">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium wrap-anywhere">{a.title}</span>
        <span className="text-xs text-muted-foreground">{formatDay(a.createdAt)}</span>
      </span>
      <p className="text-sm whitespace-pre-wrap wrap-anywhere">{a.body}</p>
    </li>
  )
  return (
    <section
      className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5"
      aria-labelledby="course-announcements"
    >
      <h2 id="course-announcements" className="flex items-center gap-2 text-lg font-semibold">
        <Megaphone className="size-5 text-primary" aria-hidden="true" /> Announcements
      </h2>
      <ul className="grid gap-3">{item(first)}</ul>
      {older.length > 0 && (
        <details className="group">
          <summary className="touch-target cursor-pointer text-sm text-primary">
            {older.length} older announcement{older.length === 1 ? '' : 's'}
          </summary>
          <ul className="mt-3 grid gap-3 border-t pt-3">{older.map(item)}</ul>
        </details>
      )}
    </section>
  )
}

export function StudentCoursePage() {
  const { courseId } = useParams()
  const me = useStudentMe()
  const course = useStudentCourse(courseId)
  const assessments = useCourseAssessments(courseId)
  const certificate = useCourseCertificate(courseId)
  const announcements = useCourseAnnouncements(courseId)
  const timeZone =
    me.data?.preferences?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  const formatDay = (iso) => formatDate(iso, timeZone, DATE_ONLY)

  if (course.isPending) {
    return (
      <StudentShell>
        <div className="grid gap-4" aria-busy="true" aria-label="Loading course">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </StudentShell>
    )
  }
  if (course.isError) {
    const apiError = toApiError(course.error)
    return (
      <StudentShell errors={[course.error]}>
        <BackLink to="/student/courses">My courses</BackLink>
        <ErrorState
          error={course.error}
          title={
            apiError.status === 403 ? 'You can’t open this course' : 'Could not load the course'
          }
          onRetry={apiError.status === 403 ? undefined : () => course.refetch()}
        />
      </StudentShell>
    )
  }

  const { enrolment, progress, resume } = course.data
  const { modules, title, stats } = course.data.course
  const allLessons = modules.flatMap((m) => m.lessons)
  const finished = progress.totalLessons > 0 && progress.completedLessons === progress.totalLessons
  const target =
    resume ?? (allLessons[0] && { lessonId: allLessons[0].id, lessonTitle: allLessons[0].title })
  const access = accessSummary({ status: 'active', expiresAt: enrolment.expiresAt }, formatDay)
  const list = assessments.data?.data ?? []
  const { byModule, end } = placeAssessments(modules, list)
  const lessonPath = (id) => `/student/courses/${courseId}/lessons/${id}`

  return (
    <StudentShell errors={[assessments.error]}>
      <BackLink to="/student/courses">My courses</BackLink>
      <section
        className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5"
        aria-labelledby="course-title"
      >
        <div className="grid gap-1">
          <h1 id="course-title" className="text-2xl font-semibold wrap-anywhere">
            {title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {stats.moduleCount} module{stats.moduleCount === 1 ? '' : 's'} · {stats.lessonCount}{' '}
            lesson{stats.lessonCount === 1 ? '' : 's'}
            {stats.estimatedMinutes ? ` · about ${stats.estimatedMinutes} minutes` : ''} ·{' '}
            {access.detail}
          </p>
        </div>
        <ProgressBar progress={progress} showCount />
        {enrolment.completedAt && (
          <p className="text-sm font-medium text-success">
            You finished every lesson on {formatDay(enrolment.completedAt)}.
          </p>
        )}
        {target && (
          <Button asChild className="w-full sm:w-fit">
            <Link to={lessonPath(target.lessonId)}>
              <PlayCircle aria-hidden="true" />
              <span className="truncate">
                {finished
                  ? 'Review from the start'
                  : progress.completedLessons || resume?.positionSeconds
                    ? 'Continue'
                    : 'Start'}
                {!finished && `: ${target.lessonTitle}`}
              </span>
            </Link>
          </Button>
        )}
      </section>

      <Announcements items={announcements.data?.data ?? []} formatDay={formatDay} />

      {modules.map((module, mi) => {
        const moduleTests = byModule.get(module.id) ?? []
        return (
          <section key={module.id} className="grid gap-2" aria-labelledby={`module-${module.id}`}>
            <h2 id={`module-${module.id}`} className="text-lg font-semibold wrap-anywhere">
              {mi + 1}. {module.title}
            </h2>
            {module.description && (
              <Markdown className="text-sm text-muted-foreground">{module.description}</Markdown>
            )}
            <ol className="divide-y overflow-hidden rounded-lg border bg-card">
              {module.lessons.map((lesson, li) => (
                <li key={lesson.id}>
                  <Link to={lessonPath(lesson.id)} className={rowClass}>
                    <LessonIcon status={lesson.progress.status} />
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="font-medium wrap-anywhere">
                        {mi + 1}.{li + 1} {lesson.title}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {LESSON_TYPES[lesson.type] ?? lesson.type}
                        {lesson.estimatedMinutes ? ` · ${lesson.estimatedMinutes} min` : ''}
                        {' · '}
                        {STATUS_TEXT[lesson.progress.status]}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
              {moduleTests.map((a) => (
                <AssessmentRow
                  key={a.id}
                  courseId={courseId}
                  assessment={a}
                  formatDay={formatDay}
                />
              ))}
            </ol>
          </section>
        )
      })}

      {end.length > 0 && (
        <section className="grid gap-2" aria-labelledby="final-assessments">
          <h2 id="final-assessments" className="text-lg font-semibold">
            Assessments
          </h2>
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {end.map((a) => (
              <AssessmentRow key={a.id} courseId={courseId} assessment={a} formatDay={formatDay} />
            ))}
          </ul>
        </section>
      )}
      <CourseCertificateCard data={certificate.data} formatDay={formatDay} />

      {assessments.isError && (
        <p className="text-sm text-destructive" role="alert">
          Could not load the assessments. {toApiError(assessments.error).message}
        </p>
      )}
    </StudentShell>
  )
}
