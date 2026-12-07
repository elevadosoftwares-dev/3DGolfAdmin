import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Banknote, CheckCircle2, Circle, CircleDot, PlayCircle } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { LanguageCode } from '@/components/contentBadges'
import { EnrolmentStatusBadge, ProgressBar } from '@/components/enrolmentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { PageHeader } from '@/components/PageHeader'
import { EnrolmentPaymentBadge } from '@/components/paymentBadges'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { LESSON_TYPES } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { daysLeft, personName } from '@/lib/enrolments'
import { Permissions } from '@/lib/permissions'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { AttemptList } from '@/features/assessments/AttemptList'
import { EnrolmentCertificateSection } from '@/features/certificates/EnrolmentCertificateSection'
import { useCourse } from '@/features/courses/hooks'
import { PaymentList } from '@/features/payments/PaymentList'
import { RecordPaymentDialog } from '@/features/payments/RecordPaymentDialog'
import { coursePrice } from '@/lib/payments'
import { EnrolmentActions } from './EnrolmentActions'
import { useEnrolment } from './hooks'

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Detail({ label, children }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}

const formatSeconds = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** @param {{ progress: import('@/api/types').LessonProgress, type: string }} props */
function LessonState({ progress, type }) {
  if (progress.status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-success">
        <CheckCircle2 className="size-4" aria-hidden="true" /> Completed{' '}
        <FormattedDate value={progress.completedAt} options={DATE_ONLY} />
      </span>
    )
  }
  if (progress.status === 'in_progress') {
    const watched =
      type === 'video' && progress.durationSeconds
        ? ` · watched to ${formatSeconds(progress.positionSeconds)} of ${formatSeconds(progress.durationSeconds)}`
        : ''
    return (
      <span className="inline-flex items-center gap-1 text-xs text-warning">
        <CircleDot className="size-4" aria-hidden="true" /> Started{watched}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Circle className="size-4" aria-hidden="true" /> Not started
    </span>
  )
}

/** Access summary sentence for the header. */
function AccessNote({ enrolment }) {
  if (enrolment.status === 'revoked') {
    return (
      <Alert variant="destructive" className="mb-4">
        <AlertDescription>
          Access was revoked <FormattedDate value={enrolment.revokedAt} />
          {enrolment.revokedBy?.name && ` by ${enrolment.revokedBy.name}`}
          {enrolment.revokeReason && `: ${enrolment.revokeReason}`}. The student cannot open the
          course.
        </AlertDescription>
      </Alert>
    )
  }
  if (enrolment.status === 'expired') {
    return (
      <Alert className="mb-4">
        <AlertDescription>
          Access ended <FormattedDate value={enrolment.expiresAt} options={DATE_ONLY} />. Change the
          expiry to let the student back in; their progress is kept.
        </AlertDescription>
      </Alert>
    )
  }
  const left = daysLeft(enrolment.expiresAt)
  if (left !== null && left < 14) {
    return (
      <Alert className="mb-4">
        <AlertDescription>
          Access ends in {left <= 0 ? 'less than a day' : `${left} day${left === 1 ? '' : 's'}`}.
        </AlertDescription>
      </Alert>
    )
  }
  return null
}

/**
 * Every assessment attempt of this student in this course.
 * @param {{ enrolment: import('@/api/types').EnrolmentDetail }} props
 */
function AssessmentHistory({ enrolment }) {
  const [page, setPage] = useState(1)
  return (
    <section className="mt-6 grid gap-3" aria-labelledby="assessment-history">
      <h2 id="assessment-history" className="text-base font-semibold">
        Assessment attempts
      </h2>
      <AttemptList
        params={{ userId: enrolment.student.id, courseId: enrolment.course.id, page, pageSize: 10 }}
        onPageChange={setPage}
        showStudent={false}
        emptyTitle="No assessment attempts yet"
      />
    </section>
  )
}

/**
 * Payments recorded for this enrolment, and recording a new one.
 * @param {{ enrolment: import('@/api/types').EnrolmentDetail }} props
 */
function EnrolmentPayments({ enrolment }) {
  const [page, setPage] = useState(1)
  const [recording, setRecording] = useState(false)
  const canManage = usePermission(Permissions.PAYMENTS_MANAGE)
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  // The course price pre-fills the amount.
  const { data: course } = useCourse(canManage && canReadCourses ? enrolment.course.id : null)
  return (
    <section className="mt-6 grid gap-3" aria-labelledby="enrolment-payments">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="enrolment-payments"
          className="flex flex-wrap items-center gap-2 text-base font-semibold"
        >
          Payments <EnrolmentPaymentBadge payment={enrolment.payment} withAmount />
        </h2>
        {canManage && (
          <Button variant="outline" onClick={() => setRecording(true)}>
            <Banknote aria-hidden="true" /> Record payment
          </Button>
        )}
      </div>
      <PaymentList
        params={{ enrolmentId: enrolment.id, purpose: 'course', page, pageSize: 10 }}
        onPageChange={setPage}
        showStudent={false}
        showCourse={false}
        emptyTitle="No payments recorded"
        emptyDescription="Record one when the student pays by bank transfer, cash or card, or mark the place as free."
      />
      <RecordPaymentDialog
        open={recording}
        onOpenChange={setRecording}
        target={{ purpose: 'course', enrolment, price: coursePrice(course) }}
      />
    </section>
  )
}

/** `/enrolments/:id`: one student's access to one course, with lesson-by-lesson progress. */
export function EnrolmentDetailPage() {
  const { id } = useParams()
  const canManage = usePermission(Permissions.ENROLMENTS_MANAGE)
  const canReadUsers = usePermission(Permissions.USERS_READ)
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  const canReadAssessments = usePermission(Permissions.ASSESSMENTS_READ)
  const canReadPayments = usePermission(Permissions.PAYMENTS_READ)
  const canReadCertificates = usePermission(Permissions.CERTIFICATES_READ)
  const { data: enrolment, isPending, isError, error, refetch } = useEnrolment(id)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading enrolment">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (isError) {
    const code = toApiError(error).code
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return (
      <ErrorState error={error} onRetry={() => refetch()} title="Could not load the enrolment" />
    )
  }

  const { student, course } = enrolment
  const courseTitle = course.title ?? course.slug

  return (
    <>
      <Link
        to="/enrolments"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Enrolments
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="wrap-anywhere">{personName(student)}</span>
            <EnrolmentStatusBadge
              status={enrolment.status}
              completed={Boolean(enrolment.completedAt)}
            />
          </span>
        }
        description={<span className="wrap-anywhere">{courseTitle}</span>}
        actions={canManage && <EnrolmentActions enrolment={enrolment} />}
      />
      <AccessNote enrolment={enrolment} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Access</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4">
              <Detail label="Student">
                {canReadUsers ? (
                  <Link
                    className="touch-target text-primary hover:underline"
                    to={`/users/${student.id}`}
                  >
                    {personName(student)}
                  </Link>
                ) : (
                  personName(student)
                )}
                <span className="block text-sm text-muted-foreground">{student.email}</span>
              </Detail>
              <Detail label="Course">
                {canReadCourses ? (
                  <Link
                    className="touch-target text-primary hover:underline"
                    to={`/courses/${course.id}`}
                  >
                    {courseTitle}
                  </Link>
                ) : (
                  courseTitle
                )}
                {course.status === 'archived' && (
                  <span className="block text-sm text-muted-foreground">
                    Archived: enrolled students keep access until their expiry.
                  </span>
                )}
              </Detail>
              <Detail label="Access ends">
                <FormattedDate value={enrolment.expiresAt} options={DATE_ONLY} fallback="Never" />
              </Detail>
              <Detail label="Granted">
                <FormattedDate value={enrolment.grantedAt} />
                {enrolment.grantedBy?.name && (
                  <span className="text-muted-foreground"> by {enrolment.grantedBy.name}</span>
                )}
                {enrolment.source === 'purchase' && (
                  <span className="block text-sm text-muted-foreground">Bought online</span>
                )}
              </Detail>
              <Detail label="Last active">
                <FormattedDate value={enrolment.lastAccessedAt} fallback="Not yet" />
              </Detail>
              {enrolment.completedAt && (
                <Detail label="Completed">
                  <FormattedDate value={enrolment.completedAt} />
                </Detail>
              )}
              {enrolment.note && (
                <Detail label="Note">
                  <span className="whitespace-pre-wrap">{enrolment.note}</span>
                </Detail>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-3">
            <CardTitle className="text-base">Progress</CardTitle>
            <ProgressBar progress={enrolment.progress} showCount />
            {enrolment.version && (
              <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                Measured against published version {enrolment.version.versionNumber} in{' '}
                <LanguageCode code={enrolment.version.languageCode} muted />
              </p>
            )}
            {enrolment.resume && (
              <p className="flex items-center gap-1 text-sm">
                <PlayCircle className="size-4 text-primary" aria-hidden="true" />
                Continues at{' '}
                <strong className="wrap-anywhere">{enrolment.resume.lessonTitle}</strong>
              </p>
            )}
          </CardHeader>
          <CardContent>
            {!enrolment.version ? (
              <p className="text-sm text-muted-foreground">
                This course has no published version, so there is nothing to show.
              </p>
            ) : (
              <ol className="grid gap-4">
                {enrolment.modules.map((module, mi) => (
                  <li key={module.id} className="rounded-lg border">
                    <p className="border-b bg-muted/40 px-3 py-2 font-medium wrap-anywhere">
                      {mi + 1}. {module.title}
                    </p>
                    <ol className="divide-y">
                      {module.lessons.map((lesson, li) => (
                        <li key={lesson.id} className="grid gap-1 px-3 py-2.5 text-sm">
                          <span className="wrap-anywhere">
                            {mi + 1}.{li + 1} {lesson.title}{' '}
                            <span className="text-xs text-muted-foreground">
                              {LESSON_TYPES[lesson.type]}
                            </span>
                          </span>
                          <LessonState progress={lesson.progress} type={lesson.type} />
                        </li>
                      ))}
                    </ol>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
      {canReadCertificates && <EnrolmentCertificateSection enrolment={enrolment} />}
      {canReadPayments && <EnrolmentPayments enrolment={enrolment} />}
      {canReadAssessments && <AssessmentHistory enrolment={enrolment} />}
    </>
  )
}
