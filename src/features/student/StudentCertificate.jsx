import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { toApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { filenameFromDisposition, saveBlob } from '@/lib/download'
import { cn } from '@/lib/utils'
import { useRequestRenewal } from './hooks'
import { studentDownload } from './session'

/** What a certificate's status means to the student. */
const STATUS_TEXT = {
  active: 'Valid',
  expired: 'Expired',
  revoked: 'Revoked',
}

/**
 * Download button for the student's own certificate PDF.
 * @param {{ certificate: { id: string, number: string }, className?: string }} props
 */
export function CertificateDownloadButton({ certificate, className }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const download = async () => {
    setPending(true)
    setError('')
    try {
      const { blob, filename } = await studentDownload(
        `/api/app/certificates/${certificate.id}/pdf`,
      )
      saveBlob(blob, filenameFromDisposition(filename, `certificate-${certificate.number}.pdf`))
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setPending(false)
    }
  }
  return (
    <div className={cn('grid gap-1', className)}>
      <Button onClick={download} disabled={pending} aria-busy={pending} className="w-full sm:w-fit">
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Download aria-hidden="true" />
        )}
        Download certificate (PDF)
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** Days before expiry from which students are offered renewal. */
const RENEWAL_WINDOW_DAYS = 90

/**
 * "Ask to renew" for an expired or soon-expiring certificate; after asking, when they asked.
 * @param {{ certificate: any, formatDay: (iso: string) => string }} props
 */
export function RenewalRequest({ certificate, formatDay }) {
  const mutation = useRequestRenewal()
  const [error, setError] = useState('')
  const [now] = useState(() => Date.now())
  if (certificate.renewalRequestedAt) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        You asked to renew this certificate on {formatDay(certificate.renewalRequestedAt)}. The 3D
        Golf team will contact you.
      </p>
    )
  }
  const soon =
    certificate.expiresAt &&
    new Date(certificate.expiresAt).getTime() - now < RENEWAL_WINDOW_DAYS * 86_400_000
  if (!certificate.canRequestRenewal || !soon) return null
  const ask = async () => {
    setError('')
    try {
      await mutation.mutateAsync({ id: certificate.id })
    } catch (err) {
      setError(toApiError(err).message)
    }
  }
  return (
    <div className="grid gap-1">
      <Button
        variant="outline"
        onClick={ask}
        disabled={mutation.isPending}
        aria-busy={mutation.isPending}
        className="w-full sm:w-fit"
      >
        {mutation.isPending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw aria-hidden="true" />
        )}
        Ask to renew
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** Link to the public check page for a certificate. */
export function VerifyLink({ certificate }) {
  return (
    <Link
      to={`/student/verify/${encodeURIComponent(certificate.number)}`}
      target="_blank"
      className="touch-target inline-flex w-fit items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
    >
      Public verification page
      <ExternalLink className="size-3.5" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </Link>
  )
}

/**
 * The certificate's number, dates and status for the student.
 * @param {{ certificate: any, formatDay: (iso: string) => string }} props
 */
export function CertificateFacts({ certificate, formatDay }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
      <dt className="text-muted-foreground">Certificate ID</dt>
      <dd className="font-mono font-medium">{certificate.number}</dd>
      <dt className="text-muted-foreground">Awarded</dt>
      <dd>{formatDay(certificate.awardedAt)}</dd>
      {certificate.issuedAt !== certificate.awardedAt && (
        <>
          <dt className="text-muted-foreground">Issued</dt>
          <dd>{formatDay(certificate.issuedAt)}</dd>
        </>
      )}
      <dt className="text-muted-foreground">
        {certificate.status === 'expired' ? 'Expired' : 'Valid until'}
      </dt>
      <dd>{certificate.expiresAt ? formatDay(certificate.expiresAt) : 'No expiry date'}</dd>
      <dt className="text-muted-foreground">Status</dt>
      <dd
        className={cn(
          'font-medium',
          certificate.status === 'active' && 'text-success',
          certificate.status === 'expired' && 'text-warning',
          certificate.status === 'revoked' && 'text-destructive',
        )}
      >
        {STATUS_TEXT[certificate.status] ?? certificate.status}
      </dd>
    </dl>
  )
}

/** @param {{ met: boolean, children: import('react').ReactNode }} props */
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
 * The course page's certificate panel: what is still needed, or the certificate itself.
 * Renders nothing when the course doesn't award certificates.
 * @param {{ data: { eligibility: any, certificate: any } | undefined, formatDay: (iso: string) => string }} props
 */
export function CourseCertificateCard({ data, formatDay }) {
  if (!data) return null
  const { eligibility, certificate } = data
  if (!certificate && !eligibility.certificatesEnabled) return null

  return (
    <section
      className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5"
      aria-labelledby="course-certificate"
    >
      <h2 id="course-certificate" className="flex items-center gap-2 text-lg font-semibold">
        <Award className="size-5 text-primary" aria-hidden="true" /> Certificate
      </h2>
      {certificate ? (
        <>
          {certificate.status === 'revoked' ? (
            <p className="text-sm text-destructive">
              This certificate was revoked. Contact 3D Golf if you think this is a mistake.
            </p>
          ) : (
            <p className="text-sm">
              {certificate.status === 'expired'
                ? 'Your certificate has expired. Ask to renew it below.'
                : `Congratulations, you earned “${certificate.credentialName}”.`}
            </p>
          )}
          <CertificateFacts certificate={certificate} formatDay={formatDay} />
          {certificate.canDownload && <CertificateDownloadButton certificate={certificate} />}
          <RenewalRequest certificate={certificate} formatDay={formatDay} />
          {certificate.status !== 'revoked' && <VerifyLink certificate={certificate} />}
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {eligibility.eligible
              ? 'You have met every requirement. Your certificate is on its way.'
              : 'You get a certificate when you:'}
          </p>
          {!eligibility.eligible && (
            <ul className="grid gap-1.5">
              <Requirement met={eligibility.lessonsComplete}>Finish every lesson</Requirement>
              {eligibility.requiredAssessments.map((a) => (
                <Requirement key={a.id} met={a.passed}>
                  Pass “{a.title}”
                </Requirement>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
