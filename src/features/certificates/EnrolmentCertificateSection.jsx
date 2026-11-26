import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, CheckCircle2, Circle, RefreshCw, ShieldX } from 'lucide-react'
import { usePermission } from '@/auth/usePermission'
import { CertificateStatusBadge, OverrideBadge } from '@/components/certificateBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ISSUE_TYPE } from '@/lib/certificates'
import { DATE_ONLY } from '@/lib/dates'
import { Permissions } from '@/lib/permissions'
import {
  CertificatePdfButton,
  IssueCertificateDialog,
  ReissueCertificateDialog,
  RevokeCertificateDialog,
} from './CertificateDialogs'
import { useEnrolmentCertificate } from './hooks'

const linkClass = 'touch-target text-primary underline-offset-4 hover:underline'

/** One requirement, ticked or not. */
function Requirement({ met, children }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      {met ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
      ) : (
        <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="wrap-anywhere">
        {children}
        <span className="sr-only">{met ? ' (done)' : ' (not yet)'}</span>
      </span>
    </li>
  )
}

/**
 * Requirements, the current certificate and past ones for one enrolment, with issue,
 * reissue and revoke for staff allowed to.
 * @param {{ enrolment: import('@/api/types').EnrolmentDetail }} props
 */
export function EnrolmentCertificateSection({ enrolment }) {
  const canIssue = usePermission(Permissions.CERTIFICATES_ISSUE)
  const canRevoke = usePermission(Permissions.CERTIFICATES_REVOKE)
  const { data, isPending, isError, error, refetch } = useEnrolmentCertificate(enrolment.id)
  const [issuing, setIssuing] = useState(false)
  const [reissuing, setReissuing] = useState(false)
  const [revoking, setRevoking] = useState(false)

  const header = (
    <h2 id="enrolment-certificate" className="text-base font-semibold">
      Certificate
    </h2>
  )

  if (isPending) {
    return (
      <section className="mt-6 grid gap-3" aria-labelledby="enrolment-certificate">
        {header}
        <Skeleton className="h-32 w-full" />
      </section>
    )
  }
  if (isError) {
    return (
      <section className="mt-6 grid gap-3" aria-labelledby="enrolment-certificate">
        {header}
        <ErrorState
          error={error}
          onRetry={() => refetch()}
          title="Could not load the certificate"
        />
      </section>
    )
  }

  const { eligibility, current, certificates } = data
  const past = certificates.filter((c) => c.id !== current?.id)
  const studentName = [enrolment.student.firstName, enrolment.student.lastName]
    .filter(Boolean)
    .join(' ')

  return (
    <section className="mt-6 grid gap-3" aria-labelledby="enrolment-certificate">
      {header}
      <Card>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <div className="grid content-start gap-2">
            <CardTitle className="text-sm">Requirements</CardTitle>
            {!eligibility.certificatesEnabled ? (
              <p className="text-sm text-muted-foreground">
                This course doesn’t award certificates. Switch them on in the course’s Certificate
                tab.
              </p>
            ) : (
              <ul className="grid gap-1.5">
                <Requirement met={eligibility.lessonsComplete}>
                  Finish every lesson
                  {eligibility.lessonsCompletedAt && (
                    <span className="text-muted-foreground">
                      {' '}
                      (<FormattedDate value={eligibility.lessonsCompletedAt} options={DATE_ONLY} />)
                    </span>
                  )}
                </Requirement>
                {eligibility.requiredAssessments.map((a) => (
                  <Requirement key={a.id} met={a.passed}>
                    Pass “{a.title}”
                  </Requirement>
                ))}
                {eligibility.accessRevoked && (
                  <Requirement met={false}>Access to the course was revoked</Requirement>
                )}
              </ul>
            )}
            {eligibility.certificatesEnabled && (
              <p className="text-sm font-medium">
                {eligibility.eligible ? 'All requirements met.' : 'Not all requirements met yet.'}
              </p>
            )}
          </div>

          <div className="grid content-start gap-3">
            <CardTitle className="text-sm">Current certificate</CardTitle>
            {current ? (
              <>
                <div className="grid gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/certificates/${current.id}`}
                      className={`${linkClass} font-mono font-medium`}
                    >
                      {current.number}
                    </Link>
                    <CertificateStatusBadge status={current.status} />
                    {current.override && <OverrideBadge />}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Issued <FormattedDate value={current.issuedAt} options={DATE_ONLY} /> ·{' '}
                    {ISSUE_TYPE[current.issueType]}
                    {' · '}
                    {current.expiresAt ? (
                      <>
                        expires <FormattedDate value={current.expiresAt} options={DATE_ONLY} />
                      </>
                    ) : (
                      'no expiry'
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CertificatePdfButton certificate={current} size="sm" />
                  {canIssue && (
                    <Button variant="outline" size="sm" onClick={() => setReissuing(true)}>
                      <RefreshCw aria-hidden="true" /> Reissue
                      <span className="sr-only"> certificate</span>
                    </Button>
                  )}
                  {canRevoke && (
                    <Button variant="ghost" size="sm" onClick={() => setRevoking(true)}>
                      <ShieldX aria-hidden="true" /> Revoke
                      <span className="sr-only"> certificate</span>
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  {certificates.some((c) => c.status === 'revoked')
                    ? 'The last certificate was revoked. A new one is only issued by hand.'
                    : eligibility.certificatesEnabled
                      ? 'None yet. It is issued automatically once every requirement is met.'
                      : 'None.'}
                </p>
                {canIssue && eligibility.certificatesEnabled && (
                  <div>
                    <Button variant="outline" size="sm" onClick={() => setIssuing(true)}>
                      <Award aria-hidden="true" /> Issue certificate
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </CardContent>
        {past.length > 0 && (
          <CardContent className="border-t pt-4">
            <p className="mb-2 text-sm font-medium">Earlier certificates</p>
            <ul className="grid gap-1.5 text-sm">
              {past.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2">
                  <Link to={`/certificates/${c.id}`} className={`${linkClass} font-mono`}>
                    {c.number}
                  </Link>
                  <CertificateStatusBadge status={c.status} />
                  <span className="text-muted-foreground">
                    issued <FormattedDate value={c.issuedAt} options={DATE_ONLY} />
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>

      <IssueCertificateDialog
        open={issuing}
        onOpenChange={setIssuing}
        enrolmentId={enrolment.id}
        studentName={studentName || enrolment.student.email}
        eligibility={eligibility}
      />
      <ReissueCertificateDialog
        certificate={reissuing ? current : null}
        onOpenChange={(open) => !open && setReissuing(false)}
      />
      <RevokeCertificateDialog
        certificate={revoking ? current : null}
        onOpenChange={(open) => !open && setRevoking(false)}
      />
    </section>
  )
}
