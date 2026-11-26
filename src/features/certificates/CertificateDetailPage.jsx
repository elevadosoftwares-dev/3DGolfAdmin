import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, RefreshCw, ShieldX } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { CertificateStatusBadge, OverrideBadge, RenewalBadge } from '@/components/certificateBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ISSUE_TYPE, isCurrent } from '@/lib/certificates'
import { DATE_ONLY } from '@/lib/dates'
import { personName } from '@/lib/enrolments'
import { Permissions } from '@/lib/permissions'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import {
  CertificatePdfButton,
  ReissueCertificateDialog,
  RevokeCertificateDialog,
} from './CertificateDialogs'
import { useCertificate } from './hooks'
import { RenewalRequestNote } from './RenewalRequestNote'

const linkClass = 'touch-target text-primary underline-offset-4 hover:underline'

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Detail({ label, children }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}

/** Why the certificate is no longer valid, at the top of the page. */
function StatusNote({ cert }) {
  if (cert.revoked) {
    return (
      <Alert variant="destructive" className="mb-4">
        <AlertDescription>
          Revoked <FormattedDate value={cert.revoked.at} />
          {cert.revoked.by?.name && ` by ${cert.revoked.by.name}`}: {cert.revoked.reason}
        </AlertDescription>
      </Alert>
    )
  }
  if (cert.replacedBy) {
    return (
      <Alert className="mb-4">
        <AlertDescription>
          Replaced <FormattedDate value={cert.replacedBy.at} /> by{' '}
          <Link to={`/certificates/${cert.replacedBy.id}`} className={`${linkClass} font-mono`}>
            {cert.replacedBy.number}
          </Link>
          .
        </AlertDescription>
      </Alert>
    )
  }
  if (cert.status === 'expired') {
    return (
      <Alert className="mb-4">
        <AlertDescription>
          Expired <FormattedDate value={cert.expiresAt} options={DATE_ONLY} />. Reissue it with a
          new expiry date to renew it.
        </AlertDescription>
      </Alert>
    )
  }
  return null
}

/** `/certificates/:id`: one certificate with its history, PDF, reissue and revoke. */
export function CertificateDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const canIssue = usePermission(Permissions.CERTIFICATES_ISSUE)
  const canRevoke = usePermission(Permissions.CERTIFICATES_REVOKE)
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  const canReadUsers = usePermission(Permissions.USERS_READ)
  const canReadCourses = usePermission(Permissions.COURSES_READ)
  const { data: cert, isPending, isError, error, refetch } = useCertificate(id)
  const [reissuing, setReissuing] = useState(false)
  const [revoking, setRevoking] = useState(false)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading certificate">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }
  if (isError) {
    const code = toApiError(error).code
    if (code === ErrorCodes.NOT_FOUND || code === ErrorCodes.VALIDATION_ERROR)
      return <NotFoundPage />
    return (
      <ErrorState error={error} onRetry={() => refetch()} title="Could not load the certificate" />
    )
  }

  const courseTitle = cert.course.title ?? cert.course.slug
  const current = isCurrent(cert.status)

  return (
    <>
      <Link
        to="/certificates"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Certificates
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{cert.number}</span>
            <CertificateStatusBadge status={cert.status} />
            {cert.override && <OverrideBadge />}
            {cert.renewalRequest && <RenewalBadge />}
          </span>
        }
        description={`${cert.studentName} · ${cert.credentialName}`}
        actions={
          <>
            <CertificatePdfButton certificate={cert} />
            {current && canIssue && (
              <Button variant="outline" onClick={() => setReissuing(true)}>
                <RefreshCw aria-hidden="true" /> Reissue
              </Button>
            )}
            {current && canRevoke && (
              <Button variant="destructive" onClick={() => setRevoking(true)}>
                <ShieldX aria-hidden="true" /> Revoke
              </Button>
            )}
          </>
        }
      />
      <StatusNote cert={cert} />
      {cert.renewalRequest && (
        <RenewalRequestNote cert={cert} canIssue={canIssue} onReissue={() => setReissuing(true)} />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">On the certificate</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4">
              <Detail label="Awarded to">{cert.studentName}</Detail>
              <Detail label="Credential">{cert.credentialName}</Detail>
              <Detail label="Awarded">
                <FormattedDate value={cert.awardedAt} options={DATE_ONLY} />
              </Detail>
              <Detail label="Expires">
                <FormattedDate value={cert.expiresAt} options={DATE_ONLY} fallback="Never" />
              </Detail>
              <Detail label="Template">{cert.template?.name ?? '–'}</Detail>
              <Detail label="Verification link">
                <a
                  href={cert.verifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`${linkClass} inline-flex items-center gap-1 break-all`}
                >
                  {cert.verifyUrl}
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </Detail>
            </dl>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Record</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4">
              <Detail label="Student">
                {canReadUsers ? (
                  <Link to={`/users/${cert.student.id}`} className={linkClass}>
                    {personName(cert.student)}
                  </Link>
                ) : (
                  personName(cert.student)
                )}
                <span className="block text-sm text-muted-foreground">{cert.student.email}</span>
              </Detail>
              <Detail label="Course">
                {canReadCourses ? (
                  <Link to={`/courses/${cert.course.id}?tab=certificate`} className={linkClass}>
                    {courseTitle}
                  </Link>
                ) : (
                  courseTitle
                )}
                {canReadEnrolments && (
                  <Link
                    to={`/enrolments/${cert.enrolmentId}`}
                    className={`${linkClass} block text-sm`}
                  >
                    View enrolment
                  </Link>
                )}
              </Detail>
              <Detail label="Issued">
                <FormattedDate value={cert.issuedAt} /> · {ISSUE_TYPE[cert.issueType]}
                {cert.issuedBy?.name && (
                  <span className="text-muted-foreground"> by {cert.issuedBy.name}</span>
                )}
              </Detail>
              {cert.issueReason && (
                <Detail label={cert.override ? 'Override reason' : 'Reason'}>
                  <span className="whitespace-pre-wrap">{cert.issueReason}</span>
                </Detail>
              )}
              {cert.replaces && (
                <Detail label="Replaces">
                  <Link
                    to={`/certificates/${cert.replaces.id}`}
                    className={`${linkClass} font-mono`}
                  >
                    {cert.replaces.number}
                  </Link>
                </Detail>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>

      <ReissueCertificateDialog
        certificate={reissuing ? cert : null}
        onOpenChange={(open) => !open && setReissuing(false)}
        onDone={(next) => navigate(`/certificates/${next.id}`)}
      />
      <RevokeCertificateDialog
        certificate={revoking ? cert : null}
        onOpenChange={(open) => !open && setRevoking(false)}
      />
    </>
  )
}
