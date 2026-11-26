import { Link } from 'react-router-dom'
import { Award, CalendarClock, ClipboardCheck, PlayCircle } from 'lucide-react'
import { EnrolmentStatusBadge, ProgressBar } from '@/components/enrolmentBadges'
import { EmptyState, ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DATE_ONLY, formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useCourseAssessments, useMyCertificates, useStudentCourses, useStudentMe } from './hooks'
import {
  accessSummary,
  assessmentsSummary,
  attemptsLeftText,
  eligibilityForStudent,
  lessonsSummary,
} from './remaining'
import { CertificateDownloadButton, RenewalRequest, VerifyLink } from './StudentCertificate'
import { StudentShell } from './StudentShell'

/** One "what's left" figure on a course card. */
function Figure({ icon: Icon, label, value, detail, tone, children }) {
  return (
    <div className="grid min-w-0 content-start gap-1 rounded-lg bg-muted/50 p-3">
      <dt className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        <Icon className="size-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="grid gap-1">
        <span
          className={cn(
            'text-lg font-semibold',
            tone === 'warn' && 'text-warning',
            tone === 'bad' && 'text-destructive',
            tone === 'good' && 'text-success',
          )}
        >
          {value}
        </span>
        <span className="text-sm text-muted-foreground">{detail}</span>
        {children}
      </dd>
    </div>
  )
}

/** The certificate earned in a course, on its card. */
function CertificateRow({ certificate, formatDay }) {
  const text = {
    active: certificate.expiresAt ? `valid until ${formatDay(certificate.expiresAt)}` : 'valid',
    expired: `expired ${formatDay(certificate.expiresAt)}`,
    revoked: 'revoked',
  }[certificate.status]
  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="grid min-w-0 gap-0.5 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <Award className="size-4 shrink-0 text-primary" aria-hidden="true" />
          Certificate <span className="font-mono">{certificate.number}</span>
        </span>
        <span
          className={cn(
            'text-muted-foreground',
            certificate.status === 'revoked' && 'text-destructive',
          )}
        >
          Awarded {formatDay(certificate.awardedAt)} · {text}
        </span>
        {certificate.status !== 'revoked' && <VerifyLink certificate={certificate} />}
      </div>
      <div className="grid gap-2">
        {certificate.canDownload && <CertificateDownloadButton certificate={certificate} />}
        <RenewalRequest certificate={certificate} formatDay={formatDay} />
      </div>
    </div>
  )
}

/** @param {{ course: object, certificate?: object, formatDay: (iso: string) => string }} props */
function CourseCard({ course, certificate, formatDay }) {
  const assessments = useCourseAssessments(course.courseId)
  const access = accessSummary(course, formatDay)
  const lessons = lessonsSummary(course.progress)
  const list = assessments.data?.data ?? []
  const tests = assessments.isSuccess ? assessmentsSummary(list) : null
  const titleId = `course-${course.courseId}`
  const coursePath = `/student/courses/${course.courseId}`
  const canStudy = course.status === 'active'
  const started = course.progress.completedLessons > 0 || Boolean(course.lastAccessedAt)

  return (
    <article aria-labelledby={titleId} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-1">
          <h2 id={titleId} className="text-lg font-semibold wrap-anywhere">
            {course.title}
          </h2>
          {course.summary && (
            <p className="line-clamp-2 text-sm text-muted-foreground">{course.summary}</p>
          )}
        </div>
        <EnrolmentStatusBadge status={course.status} completed={Boolean(course.completedAt)} />
      </header>

      <dl className="grid gap-3 sm:grid-cols-3">
        <Figure
          icon={CalendarClock}
          label="Access"
          value={access.value}
          detail={access.detail}
          tone={access.ended ? 'bad' : access.soon ? 'warn' : undefined}
        />
        <Figure
          icon={PlayCircle}
          label="Lessons"
          value={lessons.value}
          detail={lessons.detail}
          tone={lessons.left === 0 ? 'good' : undefined}
        >
          <ProgressBar progress={course.progress} className="mt-1" />
        </Figure>
        <Figure
          icon={ClipboardCheck}
          label="Assessments"
          value={tests ? tests.value : assessments.isError ? '–' : '…'}
          detail={tests ? tests.detail : assessments.isError ? 'Could not load' : 'Loading'}
          tone={tests && tests.left === 0 && list.some((a) => a.isRequired) ? 'good' : undefined}
        />
      </dl>

      {list.length > 0 && (
        <ul className="grid gap-2" aria-label={`Assessments in ${course.title}`}>
          {list.map((a) => {
            const passed = a.eligibility.status === 'passed'
            return (
              <li
                key={a.id}
                className="grid gap-1 rounded-lg border p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3"
              >
                <div className="grid min-w-0 gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`${coursePath}/assessments/${a.id}`}
                      className="touch-target font-medium text-primary wrap-anywhere underline-offset-4 hover:underline"
                    >
                      {a.title}
                    </Link>
                    <Badge variant="outline" className="font-normal">
                      {a.isRequired ? 'Required' : 'Optional'}
                    </Badge>
                  </span>
                  <span className={cn('text-muted-foreground', passed && 'text-success')}>
                    {eligibilityForStudent(a.eligibility, formatDay)}
                    {a.bestResult && ` · best score ${a.bestResult.scorePercent}%`}
                  </span>
                </div>
                {!passed && (
                  <span className="text-muted-foreground sm:text-right">
                    {attemptsLeftText(a.eligibility)}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {certificate && <CertificateRow certificate={certificate} formatDay={formatDay} />}

      <div className="flex flex-wrap gap-2">
        {canStudy ? (
          <Button asChild>
            <Link to={coursePath}>
              <PlayCircle aria-hidden="true" />
              {lessons.left === 0 ? 'Open course' : started ? 'Continue course' : 'Start course'}
              <span className="sr-only">: {course.title}</span>
            </Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            Your access has ended. Contact 3D Golf to renew it.
          </p>
        )}
      </div>
    </article>
  )
}

/** `/student/courses`: the logged-in student's courses and what they have left on each. */
export function StudentCoursesPage() {
  const me = useStudentMe()
  const courses = useStudentCourses()
  const certificates = useMyCertificates()
  const certificateFor = (courseId) => certificates.data?.data.find((k) => k.course.id === courseId)
  const timeZone =
    me.data?.preferences?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  const formatDay = (iso) => formatDate(iso, timeZone, DATE_ONLY)
  const list = courses.data?.data ?? []
  const active = list.filter((c) => c.status === 'active').length

  return (
    <StudentShell errors={[courses.error]}>
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold">
          {me.data ? `Hi ${me.data.firstName}, here are your courses` : 'My courses'}
        </h1>
        {courses.isSuccess && list.length > 0 && (
          <p className="text-muted-foreground">
            {list.length} course{list.length === 1 ? '' : 's'} · {active} with access now
          </p>
        )}
      </div>

      {courses.isPending ? (
        <div className="grid gap-4" aria-busy="true" aria-label="Loading courses">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : courses.isError ? (
        <ErrorState
          error={courses.error}
          onRetry={() => courses.refetch()}
          title="Could not load your courses"
        />
      ) : list.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState
            title="You’re not enrolled in any courses yet"
            description="Once 3D Golf gives you access to a course, it appears here."
          />
        </div>
      ) : (
        list.map((c) => (
          <CourseCard
            key={c.enrolmentId}
            course={c}
            certificate={certificateFor(c.courseId)}
            formatDay={formatDay}
          />
        ))
      )}
    </StudentShell>
  )
}
